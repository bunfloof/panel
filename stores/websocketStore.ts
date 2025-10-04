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
  console.log(`[DEBUG] Fetching token for ${uuid}`)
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

export const useWebSocketStore = create<WebSocketState>()(
  devtools(
    (set, get) => ({
      // Initial state
      socket: null,
      connected: false,
      error: null,
      updatingToken: false,
      listeners: new Map(),

      // Actions
      connect: async (serverInfo: ServerInfo) => {
        console.log(
          '[DEBUG] Connect called with server info:',
          serverInfo?.uuid
        )

        // Prevent duplicate connections
        if (activeConnection || !serverInfo?.uuid) {
          console.log(
            '[DEBUG] Skipping connection - already active or missing UUID',
            { activeConnection, uuid: serverInfo?.uuid }
          )
          return
        }

        activeConnection = true
        shouldReconnect = true

        // Close any existing connection
        const currentSocket = get().socket
        if (currentSocket) {
          console.log('[DEBUG] Closing existing socket connection')
          currentSocket.close()
          set({ socket: null, connected: false })
        }

        // Clear console logs when connecting to a new server or reconnecting
        // This prevents old logs from persisting when switching servers
        // and prevents duplicate logs on reconnection
        console.log('[DEBUG] Clearing console logs for new connection')
        // Dynamically import to avoid circular dependency
        import('./consoleStore').then(({ useConsoleStore }) => {
          useConsoleStore.getState().reset()
        })

        try {
          console.log('[DEBUG] Fetching websocket token for:', serverInfo.uuid)
          const tokenData = await fetchWebsocketToken(serverInfo.uuid)

          if (!tokenData || !shouldReconnect) {
            console.log(
              '[DEBUG] Connection cancelled - no token data or reconnect disabled'
            )
            activeConnection = false
            return
          }

          console.log(
            '[DEBUG] Creating new WebSocket connection to:',
            tokenData.socket
          )
          const ws = new WebSocket(tokenData.socket)

          ws.onopen = () => {
            console.log('[DEBUG] Socket open -> sending auth event')
            ws.send(JSON.stringify({ event: 'auth', args: [tokenData.token] }))
          }

          ws.onclose = (event) => {
            console.log(
              '[DEBUG] Socket closed - code:',
              event.code,
              'reason:',
              event.reason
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

            if (shouldReconnect) {
              console.log('[DEBUG] Scheduling reconnect in 5 seconds')
              reconnectTimeout = setTimeout(() => {
                if (shouldReconnect) {
                  console.log('[DEBUG] Attempting reconnect')
                  get().connect(serverInfo)
                }
                reconnectTimeout = null
              }, 5000)
            }
          }

          ws.onerror = (err) => {
            console.error('[DEBUG] Socket error:', err)
            set({ error: 'Socket connection error' })
            activeConnection = false
          }

          ws.onmessage = (evt) => {
            try {
              const data = JSON.parse(evt.data)
              const event = data.event
              const args = data.args || []

              console.log(`[DEBUG] Received socket event: ${event}`, args)

              if (event === 'auth success') {
                set({ connected: true })
                useServerStore.getState().setConnected(true)
                console.log('[DEBUG] Authentication successful!')

                // Request logs after auth ONLY if we haven't requested them yet
                // This prevents duplicate logs when re-authenticating due to token expiry
                setTimeout(() => {
                  import('./consoleStore').then(({ useConsoleStore }) => {
                    const consoleState = useConsoleStore.getState()
                    if (!consoleState.logsRequested) {
                      console.log(
                        '[DEBUG] Sending request for logs after initial auth'
                      )
                      consoleState.requestLogs()
                    } else {
                      console.log(
                        '[DEBUG] Skipping log request - logs already requested (token refresh)'
                      )
                    }
                  })
                }, 500)

                get().emitEvent('auth success', null)
                return
              }

              switch (event) {
                case SocketEvent.STATUS:
                  console.log(`[DEBUG] Status update: ${args[0]}`)
                  useServerStore.getState().setStatus(args[0] as ServerStatus)
                  get().emitEvent(SocketEvent.STATUS, args[0])
                  break

                case SocketEvent.TOKEN_EXPIRING:
                case SocketEvent.TOKEN_EXPIRED:
                  console.log(`[DEBUG] Got ${event} event -> refresh token`)
                  get().updateToken(serverInfo.uuid)
                  break

                case SocketEvent.JWT_ERROR:
                  console.warn(
                    '[DEBUG] JWT validation error from wings:',
                    args[0]
                  )

                  const errorMsg = String(args[0] || '').toLowerCase()
                  if (reconnectErrors.some((r) => errorMsg.includes(r))) {
                    console.log(
                      '[DEBUG] Recognized JWT error, attempting token refresh'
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

                default:
                  get().emitEvent(event, args)
                  break
              }
            } catch (ex) {
              console.warn(
                '[DEBUG] Failed to parse incoming websocket message.',
                ex
              )
            }
          }

          console.log('[DEBUG] WebSocket created, waiting for open event')
          set({ socket: ws })
        } catch (error: any) {
          console.error('[DEBUG] Error connecting to websocket:', error)
          set({ error: error?.message || 'Failed to connect' })
          activeConnection = false
        }
      },

      disconnect: () => {
        console.log('[DEBUG] Disconnecting WebSocket')
        shouldReconnect = false

        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout)
          reconnectTimeout = null
        }

        const socket = get().socket
        if (socket) {
          socket.close()
        }

        set({ socket: null, connected: false })
        activeConnection = false
      },

      updateToken: async (uuid: string) => {
        // If we're already in the process of updating token, don't do it again
        if (get().updatingToken) {
          console.log('[DEBUG] Already updating token, skipping')
          return
        }

        set({ updatingToken: true })
        console.log('[DEBUG] Updating token (refreshing) ...')

        try {
          const tokenData = await fetchWebsocketToken(uuid)
          console.log('[DEBUG] Token fetched successfully')

          const socket = get().socket
          if (socket && socket.readyState === WebSocket.OPEN) {
            console.log('[DEBUG] Socket is open, sending auth with new token')

            // Create the auth message
            const authMessage = JSON.stringify({
              event: 'auth',
              args: [tokenData.token],
            })

            // Send the auth message
            try {
              socket.send(authMessage)
              console.log('[DEBUG] Auth event sent successfully with new token')
            } catch (sendError) {
              console.error('[DEBUG] Error sending auth message:', sendError)

              if (shouldReconnect) {
                // Get server info from store
                const server = useServerStore.getState().server
                if (server) {
                  get().connect(server)
                }
              }
            }
          } else {
            console.log(
              '[DEBUG] Socket not available or not open, creating new connection'
            )

            if (shouldReconnect) {
              // Get server info from store
              const server = useServerStore.getState().server
              if (server) {
                get().connect(server)
              }
            }
          }
        } catch (err) {
          console.error('[DEBUG] Failed to update token:', err)

          if (shouldReconnect) {
            // Get server info from store
            const server = useServerStore.getState().server
            if (server) {
              get().connect(server)
            }
          }
        } finally {
          // Release the lock after a delay
          setTimeout(() => {
            set({ updatingToken: false })
            console.log('[DEBUG] Token update lock released')
          }, 1000)
        }
      },

      sendRequest: (event: string, args: any[] = []) => {
        const socket = get().socket
        if (!socket) {
          console.error('[DEBUG] Cannot send request - socket is null')
          return
        }

        if (socket.readyState !== WebSocket.OPEN) {
          console.error(
            '[DEBUG] Cannot send request - socket not open, state:',
            socket.readyState
          )
          return
        }

        try {
          const payload = JSON.stringify({ event, args })
          console.log(`[DEBUG] Sending request: ${event}`, args)
          socket.send(payload)
        } catch (error) {
          console.error('[DEBUG] Error sending request:', error)
        }
      },

      sendCommand: (command: string) => {
        if (!command || command.length === 0) {
          console.log('[DEBUG] Empty command, not sending')
          return
        }
        console.log(`[DEBUG] Sending command: ${command}`)
        get().sendRequest(SocketRequest.SEND_COMMAND, [command])
      },

      sendPowerAction: (action: PowerAction) => {
        console.log(`[DEBUG] Sending power action: ${action}`)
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
              console.error(
                `[DEBUG] Error in listener for event ${event}:`,
                error
              )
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
