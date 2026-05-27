import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import {
  ServerInfo,
  ServerStatus,
  PowerAction,
  useServerStore,
} from './serverStore'

// Socket events that can be listened to
export enum SocketEvent {
  STATUS = 'status',
  CONSOLE_OUTPUT = 'console output',
  INSTALL_OUTPUT = 'install output',
  INSTALL_STARTED = 'install started',
  INSTALL_COMPLETED = 'install completed',
  TRANSFER_LOGS = 'transfer logs',
  TRANSFER_STATUS = 'transfer status',
  DAEMON_MESSAGE = 'daemon message',
  DAEMON_ERROR = 'daemon error',
  TOKEN_EXPIRING = 'token expiring',
  TOKEN_EXPIRED = 'token expired',
  JWT_ERROR = 'jwt error',
}

// Socket requests that can be sent
export enum SocketRequest {
  SEND_LOGS = 'send logs',
  SEND_STATS = 'send stats',
  SEND_COMMAND = 'send command',
  SET_STATE = 'set state',
}

// Additional recognized errors for which we attempt a quick token refresh
const reconnectErrors = [
  'jwt: exp claim is invalid',
  'jwt: created too far in past (denylist)',
]

interface WebSocketState {
  // Connection state
  socket: WebSocket | null
  connected: boolean
  error: string | null
  updatingToken: boolean

  // Stored connection info for reconnection (like Sockette reuses the URL)
  socketUrl: string | null
  currentToken: string | null
  currentServerInfo: ServerInfo | null

  // Event listeners
  listeners: Map<string, Set<(data: any) => void>>

  // Actions
  connect: (serverInfo: ServerInfo) => Promise<void>
  disconnect: () => void
  updateToken: (uuid: string) => Promise<void>
  sendCommand: (command: string) => void
  sendPowerAction: (action: PowerAction) => void
  sendRequest: (event: string, args: any[]) => void

  // Event listener management
  addListener: (event: string, callback: (data: any) => void) => void
  removeListener: (event: string, callback: (data: any) => void) => void
  emitEvent: (event: string, data: any) => void

  // Internal helpers for the store
  setSocket: (socket: WebSocket | null) => void
  setConnected: (connected: boolean) => void
  setError: (error: string | null) => void
  setUpdatingToken: (updating: boolean) => void
}

// Fetch websocket token
async function fetchWebsocketToken(uuid: string) {
  console.log(`[WS] Fetching token for ${uuid}`)
  const resp = await fetch(`/api/client/servers/${uuid}/websocket`, {
    credentials: 'include',
    cache: 'no-store', // Make sure we don't get a cached token
  })

  if (!resp.ok) {
    throw new Error('Failed to fetch websocket token from panel')
  }

  const data = await resp.json()
  if (!data?.data?.token || !data?.data?.socket) {
    throw new Error('Websocket token or socket missing in panel response')
  }

  return { token: data.data.token, socket: data.data.socket }
}

// Singleton tracking for sockets
let activeConnection = false
let shouldReconnect = true
let reconnectTimeout: NodeJS.Timeout | null = null

// Sockette-like reconnection config (matching original Pterodactyl)
const RECONNECT_TIMEOUT = 1000 // 1 second between attempts (same as Sockette)
const MAX_RECONNECT_ATTEMPTS = 20 // 20 attempts before giving up (same as Sockette)
let reconnectAttempts = 0

export const useWebSocketStore = create<WebSocketState>()(
  devtools(
    (set, get) => ({
      // Initial state
      socket: null,
      connected: false,
      error: null,
      updatingToken: false,
      socketUrl: null,
      currentToken: null,
      currentServerInfo: null,
      listeners: new Map(),

      // Actions
      connect: async (serverInfo: ServerInfo) => {
        console.log('[WS] Connect called with server info:', serverInfo?.uuid)

        // Prevent duplicate connections
        if (activeConnection || !serverInfo?.uuid) {
          console.log(
            '[WS] Skipping connection - already active or missing UUID',
            {
              activeConnection,
              uuid: serverInfo?.uuid,
            }
          )
          return
        }

        // Check if we already have an active socket for this server
        const existingSocket = get().socket
        const existingServerInfo = get().currentServerInfo
        const isConnected = get().connected

        if (existingSocket && existingServerInfo?.uuid === serverInfo.uuid) {
          const readyState = existingSocket.readyState
          console.log(
            '[WS] Existing socket found for this server, readyState:',
            readyState,
            'connected:',
            isConnected
          )

          // If socket is OPEN and we're connected, skip reconnection
          if (readyState === WebSocket.OPEN && isConnected) {
            console.log(
              '[WS] Already connected to this server, skipping reconnection'
            )
            return
          }

          // If socket is CONNECTING, wait for it
          if (readyState === WebSocket.CONNECTING) {
            console.log(
              '[WS] Socket is still connecting, skipping duplicate connection attempt'
            )
            return
          }
        }

        activeConnection = true
        shouldReconnect = true

        // Only reset reconnect attempts on fresh connection (not during retry sequence)
        if (get().error !== 'connecting') {
          reconnectAttempts = 0
        }

        // Clear any pending reconnect timeout from previous connection
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout)
          reconnectTimeout = null
        }

        // Close any existing connection
        const currentSocket = get().socket
        if (currentSocket) {
          console.log('[WS] Closing existing socket connection')
          currentSocket.close()
          set({ socket: null, connected: false })
        }

        // Clear console logs when connecting to a new server
        // Only clear if this is a different server
        if (
          !existingServerInfo ||
          existingServerInfo.uuid !== serverInfo.uuid
        ) {
          console.log('[WS] Clearing console logs for new server connection')
          import('./consoleStore').then(({ useConsoleStore }) => {
            useConsoleStore.getState().reset()
          })
        }

        // Store server info for reconnection
        set({ currentServerInfo: serverInfo })

        try {
          // Reuse the cached websocket URL + token when reconnecting to the same
          // server. This matches Pterodactyl's Sockette behavior: the panel token
          // endpoint (`/api/client/servers/{uuid}/websocket`) is only called when
          // we have no token yet, when switching servers, or when wings invalidates
          // the JWT (handled below via `token expiring` / `token expired` / `jwt
          // error` events on the existing socket). Without this short-circuit every
          // dropped WebSocket flashes the "having some trouble connecting" banner
          // because we'd refetch a token before each reconnect attempt.
          const isSameServer =
            !!existingServerInfo &&
            existingServerInfo.uuid === serverInfo.uuid
          let socketUrl = get().socketUrl
          let token = get().currentToken
          const hasCachedAuth = isSameServer && !!socketUrl && !!token

          if (!hasCachedAuth) {
            console.log('[WS] Fetching websocket token for:', serverInfo.uuid)
            const tokenData = await fetchWebsocketToken(serverInfo.uuid)

            if (!tokenData || !shouldReconnect) {
              console.log(
                '[WS] Connection cancelled - no token data or reconnect disabled'
              )
              activeConnection = false
              return
            }

            socketUrl = tokenData.socket
            token = tokenData.token

            // Store the socket URL and token for future reconnections
            set({ socketUrl, currentToken: token })
          } else {
            console.log(
              '[WS] Reusing cached websocket token for same-server reconnect (skipping panel token request)'
            )
          }

          if (!shouldReconnect) {
            activeConnection = false
            return
          }

          console.log('[WS] Creating new WebSocket connection to:', socketUrl)
          const ws = new WebSocket(socketUrl!)

          ws.onopen = () => {
            console.log('[WS] Socket open -> sending auth event')
            const token = get().currentToken
            if (token) {
              ws.send(JSON.stringify({ event: 'auth', args: [token] }))
            }
          }

          ws.onclose = (event) => {
            // Log with timestamp for debugging timing issues
            console.log(
              `[WS] Socket closed at ${new Date().toISOString()} - code: ${
                event.code
              }, reason: "${event.reason}", wasClean: ${event.wasClean}`
            )
            set({ connected: false })
            activeConnection = false

            // Update server store connection status
            useServerStore.getState().setConnected(false)

            // Clear any existing reconnect timeout
            if (reconnectTimeout) {
              clearTimeout(reconnectTimeout)
              reconnectTimeout = null
            }

            // Handle special close codes (matching Pterodactyl's behavior)
            // 4409 = server suspended, 4400 = reserved for future use
            if (event.code === 4409 || event.code === 4400) {
              console.log(
                '[WS] Server suspended or special close code, not reconnecting'
              )
              shouldReconnect = false
              return
            }

            // Normal close codes (1000, 1001) don't trigger reconnection
            // These indicate intentional disconnection
            if (event.code === 1000 || event.code === 1001) {
              console.log('[WS] Normal close, not auto-reconnecting')
              return
            }

            if (shouldReconnect) {
              reconnectAttempts++

              if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
                // After max attempts, show the hard error (matches Pterodactyl's
                // SOCKET_CONNECT_ERROR from Sockette's `onmaximum`).
                console.log('[WS] Max reconnect attempts reached')
                set({
                  error:
                    'Failed to connect to websocket instance after multiple attempts: try refreshing the page.',
                })
                reconnectAttempts = 0
                return
              }

              // IMPORTANT: do NOT set `error: 'connecting'` from onclose.
              //
              // Pterodactyl only flips the "connecting" banner on from its
              // SOCKET_ERROR handler, which Sockette emits from the browser's
              // `onerror` callback — i.e. only for actual connection failures.
              // A routine `onclose` (e.g. wings closing an idle socket every
              // ~60s for an offline server) fires SOCKET_CLOSE in Pterodactyl,
              // which only clears `connected` and lets the console spinner
              // show during the gap — no red banner.
              //
              // Setting `connected: false` above is enough to show the console
              // loading spinner; we leave `error` untouched here so a silent
              // idle-close + reconnect cycle stays silent at the page-banner
              // level, matching the reference panel.

              console.log(
                `[WS] Scheduling reconnect attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${RECONNECT_TIMEOUT}ms`
              )
              reconnectTimeout = setTimeout(() => {
                if (shouldReconnect) {
                  console.log('[WS] Attempting reconnect')
                  get().connect(serverInfo)
                }
                reconnectTimeout = null
              }, RECONNECT_TIMEOUT)
            }
          }

          ws.onerror = (err) => {
            console.error('[WS] Socket error:', err)
            // Match Pterodactyl's SOCKET_ERROR behavior: only the browser's
            // `onerror` callback (actual connection failures — e.g. wings
            // unreachable, TLS error) flips the banner on. The reconnect
            // itself is still driven by onclose below.
            set({ error: 'connecting' })
          }

          ws.onmessage = (evt) => {
            try {
              const data = JSON.parse(evt.data)
              const event = data.event
              const args = data.args || []

              console.log(`[WS] Received socket event: ${event}`, args)

              if (event === 'auth success') {
                // Clear error and set connected (matching Pterodactyl's behavior)
                set({ connected: true, error: null })
                useServerStore.getState().setConnected(true)
                // Reset reconnect attempts on successful connection
                reconnectAttempts = 0
                console.log('[WS] Authentication successful!')

                // Tell wings to start streaming `stats` events for this server.
                // Matches Pterodactyl's ServerDetailsBlock behavior. We send this
                // on EVERY successful auth (including reconnects/token refreshes)
                // so wings keeps pushing stats every ~2 seconds, which doubles as
                // a keepalive — without it an idle WebSocket gets silently closed
                // by network intermediaries / wings's read deadline after ~60s,
                // causing the "connecting" banner to flash repeatedly.
                try {
                  ws.send(
                    JSON.stringify({
                      event: SocketRequest.SEND_STATS,
                      args: [null],
                    })
                  )
                  console.log('[WS] Requested stats stream after auth')
                } catch (e) {
                  console.warn('[WS] Failed to request stats stream:', e)
                }

                // Request logs after auth ONLY if we haven't requested them yet
                setTimeout(() => {
                  import('./consoleStore').then(({ useConsoleStore }) => {
                    const consoleState = useConsoleStore.getState()
                    if (!consoleState.logsRequested) {
                      console.log(
                        '[WS] Sending request for logs after initial auth'
                      )
                      consoleState.requestLogs()
                    } else {
                      console.log(
                        '[WS] Skipping log request - logs already requested (token refresh)'
                      )
                    }
                  })
                }, 500)

                get().emitEvent('auth success', null)
                return
              }

              switch (event) {
                case SocketEvent.STATUS:
                  console.log(`[WS] Status update: ${args[0]}`)
                  useServerStore.getState().setStatus(args[0] as ServerStatus)
                  get().emitEvent(SocketEvent.STATUS, args[0])
                  break

                case SocketEvent.TOKEN_EXPIRING:
                case SocketEvent.TOKEN_EXPIRED:
                  // KEY CHANGE: Just update token on existing socket, don't create new connection
                  console.log(
                    `[WS] Got ${event} event -> refresh token on existing socket`
                  )
                  get().updateToken(serverInfo.uuid)
                  break

                case SocketEvent.JWT_ERROR:
                  console.warn('[WS] JWT validation error from wings:', args[0])

                  const errorMsg = String(args[0] || '').toLowerCase()
                  if (reconnectErrors.some((r) => errorMsg.includes(r))) {
                    console.log(
                      '[WS] Recognized JWT error, attempting token refresh on existing socket'
                    )
                    get().updateToken(serverInfo.uuid)
                  } else {
                    set({
                      connected: false,
                      error:
                        'There was an error validating the credentials for the websocket. Please refresh the page.',
                    })
                  }
                  break

                case SocketEvent.TRANSFER_STATUS:
                  // Handle transfer status like original Pterodactyl
                  const status = args[0]
                  if (status === 'starting' || status === 'success') {
                    get().emitEvent(event, args)
                    break
                  }

                  // Force reconnection to connect to target node. We need to
                  // invalidate the cached socketUrl/currentToken here because the
                  // target node has a different URL and a different JWT — the
                  // connect() call below must hit the panel token endpoint again
                  // to get fresh credentials for the new node.
                  console.log(
                    '[WS] Transfer status requires reconnection to target node'
                  )
                  const currentSocket = get().socket
                  if (currentSocket) {
                    currentSocket.close()
                  }
                  set({
                    error: 'connecting',
                    connected: false,
                    socket: null,
                    socketUrl: null,
                    currentToken: null,
                  })
                  activeConnection = false

                  // Reconnect after a brief delay
                  setTimeout(() => {
                    get().connect(serverInfo)
                  }, 500)
                  break

                default:
                  get().emitEvent(event, args)
                  break
              }
            } catch (ex) {
              console.warn(
                '[WS] Failed to parse incoming websocket message.',
                ex
              )
            }
          }

          console.log('[WS] WebSocket created, waiting for open event')
          set({ socket: ws })
        } catch (error: any) {
          console.error('[WS] Error connecting to websocket:', error)
          activeConnection = false

          // Clear any existing reconnect timeout
          if (reconnectTimeout) {
            clearTimeout(reconnectTimeout)
            reconnectTimeout = null
          }

          if (shouldReconnect) {
            reconnectAttempts++

            if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
              console.log(
                '[WS] Max reconnect attempts reached during token fetch'
              )
              set({
                error:
                  'Failed to connect to websocket instance after multiple attempts: try refreshing the page.',
              })
              reconnectAttempts = 0
              return
            }

            // Show "connecting" error state immediately
            set({ error: 'connecting' })

            console.log(
              `[WS] Token fetch failed, scheduling reconnect attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${RECONNECT_TIMEOUT}ms`
            )
            reconnectTimeout = setTimeout(() => {
              if (shouldReconnect) {
                console.log(
                  '[WS] Attempting reconnect after token fetch failure'
                )
                get().connect(serverInfo)
              }
              reconnectTimeout = null
            }, RECONNECT_TIMEOUT)
          } else {
            set({ error: error?.message || 'Failed to connect' })
          }
        }
      },

      disconnect: () => {
        console.log('[WS] Disconnecting WebSocket')
        shouldReconnect = false
        reconnectAttempts = 0

        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout)
          reconnectTimeout = null
        }

        const socket = get().socket
        if (socket) {
          socket.close(1000) // Normal closure
        }

        set({
          socket: null,
          connected: false,
          error: null,
          socketUrl: null,
          currentToken: null,
          currentServerInfo: null,
        })
        activeConnection = false
      },

      // KEY CHANGE: updateToken now ONLY sends auth on existing socket, never creates new connection
      updateToken: async (uuid: string) => {
        // If we're already in the process of updating token, don't do it again
        if (get().updatingToken) {
          console.log('[WS] Already updating token, skipping')
          return
        }

        set({ updatingToken: true })
        console.log('[WS] Refreshing token on existing socket...')

        try {
          const tokenData = await fetchWebsocketToken(uuid)
          console.log('[WS] New token fetched successfully')

          // Store the new token
          set({ currentToken: tokenData.token })

          const socket = get().socket
          if (socket && socket.readyState === WebSocket.OPEN) {
            console.log('[WS] Sending auth with new token on existing socket')
            socket.send(
              JSON.stringify({ event: 'auth', args: [tokenData.token] })
            )
            console.log('[WS] Auth event sent successfully with new token')
          } else {
            // Socket is not open - this means it's in a connecting/closing state
            // The onclose handler will trigger reconnection if needed
            // We should NOT call connect() here as that would create duplicate connections
            console.log(
              '[WS] Socket not in OPEN state during token refresh, readyState:',
              socket?.readyState
            )
          }
        } catch (err) {
          console.error('[WS] Failed to fetch new token:', err)
          // Don't call connect() here - if the socket closes, onclose will handle reconnection
          // If the socket is still open, the old token might still work for a bit
        } finally {
          // Release the lock after a delay
          setTimeout(() => {
            set({ updatingToken: false })
            console.log('[WS] Token update lock released')
          }, 1000)
        }
      },

      sendRequest: (event: string, args: any[] = []) => {
        const socket = get().socket
        if (!socket) {
          console.error('[WS] Cannot send request - socket is null')
          return
        }

        if (socket.readyState !== WebSocket.OPEN) {
          console.error(
            '[WS] Cannot send request - socket not open, state:',
            socket.readyState
          )
          return
        }

        try {
          const payload = JSON.stringify({ event, args })
          console.log(`[WS] Sending request: ${event}`, args)
          socket.send(payload)
        } catch (error) {
          console.error('[WS] Error sending request:', error)
        }
      },

      sendCommand: (command: string) => {
        if (!command || command.length === 0) {
          console.log('[WS] Empty command, not sending')
          return
        }
        console.log(`[WS] Sending command: ${command}`)
        get().sendRequest(SocketRequest.SEND_COMMAND, [command])
      },

      sendPowerAction: (action: PowerAction) => {
        console.log(`[WS] Sending power action: ${action}`)
        get().sendRequest(SocketRequest.SET_STATE, [action])
      },

      addListener: (event: string, callback: (data: any) => void) => {
        const listeners = get().listeners

        // Get or create the Set for this event
        if (!listeners.has(event)) {
          listeners.set(event, new Set())
        }

        // Add the callback to the Set
        listeners.get(event)?.add(callback)

        // Update the store with the modified Map
        set({ listeners: new Map(listeners) })
      },

      removeListener: (event: string, callback: (data: any) => void) => {
        const listeners = get().listeners

        if (listeners.has(event)) {
          listeners.get(event)?.delete(callback)

          // Clean up empty sets
          if (listeners.get(event)?.size === 0) {
            listeners.delete(event)
          }

          // Update the store with the modified Map
          set({ listeners: new Map(listeners) })
        }
      },

      emitEvent: (event: string, data: any) => {
        const listeners = get().listeners

        if (listeners.has(event)) {
          listeners.get(event)?.forEach((callback) => {
            try {
              callback(data)
            } catch (error) {
              console.error(`[WS] Error in listener for event ${event}:`, error)
            }
          })
        }
      },

      setSocket: (socket: WebSocket | null) => set({ socket }),
      setConnected: (connected: boolean) => {
        set({ connected })
        useServerStore.getState().setConnected(connected)
      },
      setError: (error: string | null) => set({ error }),
      setUpdatingToken: (updating: boolean) => set({ updatingToken: updating }),
    }),
    { name: 'websocket-store' }
  )
)
