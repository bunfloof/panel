'use client'

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
  useCallback,
} from 'react'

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

export type PowerAction = 'start' | 'stop' | 'restart' | 'kill'

export interface ServerState {
  status: 'offline' | 'starting' | 'running' | 'stopping' | null
  isInstalling: boolean
  isTransferring: boolean
  isNodeUnderMaintenance: boolean
}

// Additional recognized errors for which we attempt a quick token refresh
const reconnectErrors = [
  'jwt: exp claim is invalid',
  'jwt: created too far in past (denylist)',
]

interface WebSocketContextProps {
  socket: WebSocket | null
  connected: boolean
  error: string | null
  serverState: ServerState
  sendRequest: (event: string, args: any[]) => void
  sendCommand: (command: string) => void
  sendPowerAction: (action: PowerAction) => void
  addListener: (event: string, callback: (data: any) => void) => void
  removeListener: (event: string, callback: (data: any) => void) => void
}

interface ServerInfo {
  id: string
  uuid: string
  isInstalling: boolean
  isTransferring: boolean
  isNodeUnderMaintenance: boolean
}

// Create the context with a default fallback
const WebSocketContext = createContext<WebSocketContextProps>({
  socket: null,
  connected: false,
  error: null,
  serverState: {
    status: null,
    isInstalling: false,
    isTransferring: false,
    isNodeUnderMaintenance: false,
  },
  sendRequest: () => {},
  sendCommand: () => {},
  sendPowerAction: () => {},
  addListener: () => {},
  removeListener: () => {},
})

// Hook to use the WebSocket context
export const useWebSocket = () => {
  return useContext(WebSocketContext)
}

// Fetch websocket token
async function fetchWebsocketToken(uuid: string) {
  console.log(`[DEBUG] Fetching token for ${uuid}`)
  const resp = await fetch(
    `https://panel.furweb.com/api/client/servers/${uuid}/websocket`,
    {
      credentials: 'include',
      cache: 'no-store', // Make sure we don't get a cached token
    }
  )

  if (!resp.ok) {
    throw new Error('Failed to fetch websocket token from panel')
  }

  const data = await resp.json()
  if (!data?.data?.token || !data?.data?.socket) {
    throw new Error('Websocket token or socket missing in panel response')
  }

  console.log(
    `[DEBUG] Got new token expiring at: ${new Date(
      JSON.parse(atob(data.data.token.split('.')[1])).exp * 1000
    ).toLocaleTimeString()}`
  )
  return { token: data.data.token, socket: data.data.socket }
}

interface WebSocketProviderProps {
  children: ReactNode
  serverInfo: ServerInfo | null
}

// Global connection tracking to prevent duplicates
let activeConnection = false
// Global reconnection control flag
let shouldReconnect = true

export function WebSocketProvider({
  children,
  serverInfo,
}: WebSocketProviderProps) {
  // Only try to connect if we have server info
  const hasServerInfo = !!serverInfo && !!serverInfo.uuid

  const [connected, setConnected] = useState(false)
  const [socket, setSocket] = useState<WebSocket | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [serverState, setServerState] = useState<ServerState>({
    status: null,
    isInstalling: serverInfo?.isInstalling || false,
    isTransferring: serverInfo?.isTransferring || false,
    isNodeUnderMaintenance: serverInfo?.isNodeUnderMaintenance || false,
  })

  // References
  const socketRef = useRef<WebSocket | null>(null)
  const updatingTokenRef = useRef(false)
  const listenersRef = useRef<Map<string, Set<(data: any) => void>>>(new Map())
  const debugRef = useRef<boolean>(false)
  const serverUuidRef = useRef<string | null>(serverInfo?.uuid || null)
  const connectionAttemptRef = useRef<boolean>(false)
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Keep server UUID ref in sync with prop
  useEffect(() => {
    if (serverInfo?.uuid) {
      serverUuidRef.current = serverInfo.uuid
      // Only allow reconnection when we have server info
      shouldReconnect = true
    } else {
      // Disable reconnection when we don't have server info
      shouldReconnect = false
    }
  }, [serverInfo])

  // Keep socketRef in sync with socket state
  useEffect(() => {
    socketRef.current = socket
  }, [socket])

  // Add a listener for a specific event
  const addListener = useCallback(
    (event: string, callback: (data: any) => void) => {
      if (!listenersRef.current.has(event)) {
        listenersRef.current.set(event, new Set())
      }
      listenersRef.current.get(event)?.add(callback)
    },
    []
  )

  // Remove a listener for a specific event
  const removeListener = useCallback(
    (event: string, callback: (data: any) => void) => {
      if (listenersRef.current.has(event)) {
        listenersRef.current.get(event)?.delete(callback)
      }
    },
    []
  )

  // Emit an event to all listeners
  const emitEvent = useCallback((event: string, data: any) => {
    if (listenersRef.current.has(event)) {
      listenersRef.current.get(event)?.forEach((callback) => {
        try {
          callback(data)
        } catch (error) {
          console.error(`[DEBUG] Error in listener for event ${event}:`, error)
        }
      })
    }
  }, [])

  // Send a request to the server
  const sendRequest = useCallback((event: string, args: any[] = []) => {
    const currentSocket = socketRef.current
    if (!currentSocket || currentSocket.readyState !== WebSocket.OPEN) return

    currentSocket.send(
      JSON.stringify({
        event,
        args,
      })
    )
  }, [])

  // Send a command to the server
  const sendCommand = useCallback(
    (command: string) => {
      if (!command || command.length === 0) return
      sendRequest(SocketRequest.SEND_COMMAND, [command])
    },
    [sendRequest]
  )

  // Send a power action to the server
  const sendPowerAction = useCallback(
    (action: PowerAction) => {
      sendRequest(SocketRequest.SET_STATE, [action])
    },
    [sendRequest]
  )

  // Update token with fix for React's closure behavior
  const updateToken = useCallback(async (uuid: string) => {
    // If we're already in the process of updating token, don't do it again
    if (updatingTokenRef.current) {
      console.log('[DEBUG] Already updating token, skipping')
      return
    }

    updatingTokenRef.current = true
    console.log('[DEBUG] Updating token (refreshing) ...')

    try {
      const newTokenData = await fetchWebsocketToken(uuid)
      console.log('[DEBUG] Token fetched successfully')

      // Get the current socket from ref, not from closure
      const currentSocket = socketRef.current

      if (currentSocket && currentSocket.readyState === WebSocket.OPEN) {
        console.log('[DEBUG] Socket is open, sending auth with new token')

        // Create the auth message
        const authMessage = JSON.stringify({
          event: 'auth',
          args: [newTokenData.token],
        })

        // Send the auth message
        try {
          currentSocket.send(authMessage)
          console.log('[DEBUG] Auth event sent successfully with new token')
        } catch (sendError) {
          console.error('[DEBUG] Error sending auth message:', sendError)
          // Only reconnect if should reconnect is true
          if (shouldReconnect) {
            connectToWebsocket(uuid)
          }
        }
      } else {
        console.log(
          '[DEBUG] Socket not available or not open, creating new connection'
        )
        // Only reconnect if should reconnect is true
        if (shouldReconnect) {
          connectToWebsocket(uuid)
        }
      }
    } catch (err) {
      console.error('[DEBUG] Failed to update token:', err)

      const uuid = serverUuidRef.current
      if (uuid && shouldReconnect) {
        connectToWebsocket(uuid)
      }
    } finally {
      // Release the lock after a delay
      setTimeout(() => {
        updatingTokenRef.current = false
        console.log('[DEBUG] Token update lock released')
      }, 1000)
    }
  }, [])

  // Connect to websocket with a new token
  const connectToWebsocket = useCallback((uuid: string) => {
    // Don't attempt connection if we should not reconnect
    if (!shouldReconnect) {
      console.log('[DEBUG] Reconnection is disabled, not connecting')
      return
    }

    // Check if we've already attempted connection in this instance
    if (connectionAttemptRef.current || activeConnection) {
      console.log('[DEBUG] Connection already attempted or active, skipping')
      return
    }

    // Mark that we're attempting a connection
    connectionAttemptRef.current = true
    activeConnection = true

    // If we have a socket, close it
    if (socketRef.current) {
      console.log('[DEBUG] Closing existing socket before connecting')
      socketRef.current.close()

      // Reset socket state
      setSocket(null)
      socketRef.current = null
    }

    // We'll fetch a brand new token & socket URL, then connect
    fetchWebsocketToken(uuid)
      .then((tokenData) => {
        if (!tokenData) return

        // Check again if we should reconnect before creating a socket
        if (!shouldReconnect) {
          console.log(
            '[DEBUG] Reconnection is now disabled, aborting connection'
          )
          activeConnection = false
          connectionAttemptRef.current = false
          return
        }

        const wsUrl = tokenData.socket
        const token = tokenData.token

        console.log('[DEBUG] Creating new WebSocket:', wsUrl)
        const ws = new WebSocket(wsUrl)

        ws.onopen = () => {
          console.log('[DEBUG] Socket open -> sending auth event')
          ws.send(JSON.stringify({ event: 'auth', args: [token] }))
        }

        ws.onclose = () => {
          console.log('[DEBUG] Socket closed - will attempt reconnect')
          setConnected(false)
          activeConnection = false

          // Clear the socket reference
          setSocket(null)
          socketRef.current = null

          // Clear any existing reconnect timeout
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current)
            reconnectTimeoutRef.current = null
          }

          // Only attempt reconnect if we should reconnect
          if (shouldReconnect) {
            // Attempt reconnect after a delay
            reconnectTimeoutRef.current = setTimeout(() => {
              // Get the current UUID from the ref
              const currentUuid = serverUuidRef.current
              connectionAttemptRef.current = false
              if (currentUuid && shouldReconnect) {
                connectToWebsocket(currentUuid)
              }
              reconnectTimeoutRef.current = null
            }, 5000)
          } else {
            console.log(
              '[DEBUG] Reconnection is disabled, not scheduling reconnect'
            )
            connectionAttemptRef.current = false
          }
        }

        ws.onerror = (err) => {
          console.error('[DEBUG] Socket error:', err)
          activeConnection = false
        }

        ws.onmessage = (evt) => {
          handleOnMessage(evt, uuid, ws)
        }

        // Update both the state and the ref
        setSocket(ws)
        socketRef.current = ws
      })
      .catch((error) => {
        console.error('[DEBUG] Error connecting to websocket:', error)
        setError(error?.message || 'Failed to connect')
        activeConnection = false
        connectionAttemptRef.current = false
      })
  }, [])

  // Handle socket messages
  const handleOnMessage = useCallback(
    (event: MessageEvent, uuid: string, ws: WebSocket) => {
      try {
        const data = JSON.parse(event.data)
        const evt = data.event
        const args = data.args || []

        // Log all messages for debugging
        if (debugRef.current) {
          //console.log(`[DEBUG] Received socket event: ${evt}`, args);
        }

        if (evt === 'auth success') {
          setConnected(true)
          console.log('[DEBUG] Authentication successful!')
          emitEvent('auth success', null)
          return
        }

        switch (evt) {
          case SocketEvent.STATUS:
            setServerState((prev) => ({ ...prev, status: args[0] as any }))
            emitEvent(SocketEvent.STATUS, args[0])
            break

          case SocketEvent.TOKEN_EXPIRING:
            console.log('[DEBUG] Got token expiring event -> "updateToken"')
            // Turn on debug logging
            debugRef.current = true
            updateToken(uuid)
            break

          case SocketEvent.TOKEN_EXPIRED:
            console.log('[DEBUG] Got token expired event -> "updateToken"')
            debugRef.current = true
            updateToken(uuid)
            break

          case SocketEvent.JWT_ERROR:
            console.warn('[DEBUG] JWT validation error from wings:', args[0])

            const errorMsg = String(args[0] || '').toLowerCase()
            if (reconnectErrors.some((r) => errorMsg.includes(r))) {
              console.log(
                '[DEBUG] Recognized JWT error, attempting token refresh'
              )
              updateToken(uuid)
            } else {
              setConnected(false)
              setError(
                'There was an error validating the credentials for the websocket. Please refresh the page.'
              )
            }
            break

          // For all other events, just emit them to any listeners
          default:
            emitEvent(evt, args)
            break
        }
      } catch (ex) {
        console.warn('[DEBUG] Failed to parse incoming websocket message.', ex)
      }
    },
    [emitEvent, updateToken]
  )

  // Initial connection
  useEffect(() => {
    if (!hasServerInfo || !serverInfo.uuid) {
      console.log('[DEBUG] No server info available, skipping connection')
      return
    }

    // Reset connection attempt flag when uuid changes
    if (serverUuidRef.current !== serverInfo.uuid) {
      connectionAttemptRef.current = false
    }

    const uuid = serverInfo.uuid
    console.log('[DEBUG] Initializing WebSocket connection for server:', uuid)

    // Store the UUID in the ref
    serverUuidRef.current = uuid

    // Connect if we haven't already - enable reconnection
    shouldReconnect = true

    if (!connectionAttemptRef.current && !activeConnection) {
      connectToWebsocket(uuid)
    }

    // Cleanup on unmount
    return () => {
      // Disable reconnection attempts when unmounting
      shouldReconnect = false
      console.log(
        '[DEBUG] Closing WebSocket connection on unmount and disabling reconnect'
      )

      // Clear any reconnect timeout
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
        reconnectTimeoutRef.current = null
      }

      if (socketRef.current) {
        socketRef.current.close()
        socketRef.current = null
        activeConnection = false
        connectionAttemptRef.current = false
      }
    }
  }, [hasServerInfo, serverInfo, connectToWebsocket])

  // Context value
  const contextValue = {
    socket,
    connected,
    error,
    serverState,
    sendRequest,
    sendCommand,
    sendPowerAction,
    addListener,
    removeListener,
  }

  return (
    <WebSocketContext.Provider value={contextValue}>
      {children}
    </WebSocketContext.Provider>
  )
}
