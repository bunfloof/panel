'use client'

import { useParams } from 'next/navigation'
import { useEffect, useRef, useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon } from 'lucide-react'
import 'xterm/css/xterm.css'

// Socket events that can be listened to
enum SocketEvent {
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
enum SocketRequest {
  SEND_LOGS = 'send logs',
  SEND_COMMAND = 'send command',
  SET_STATE = 'set state',
}

type PowerAction = 'start' | 'stop' | 'restart' | 'kill'

interface ServerState {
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

export default function ConsolePage() {
  const params = useParams()
  const serverId = params.id as string

  const [server, setServer] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [socket, setSocket] = useState<WebSocket | null>(null)
  const [command, setCommand] = useState('')
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [serverState, setServerState] = useState<ServerState>({
    status: null,
    isInstalling: false,
    isTransferring: false,
    isNodeUnderMaintenance: false,
  })

  // --- References
  const updatingTokenRef = useRef(false)
  const pendingLines = useRef<string[]>([])
  const fetchedServerIdRef = useRef<string | null>(null)
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstance = useRef<any>(null)
  const fitAddon = useRef<any>(null)
  const terminalInitialized = useRef<boolean>(false)
  const debugRef = useRef<boolean>(false)
  // CRITICAL: Add a ref to track the socket
  const socketRef = useRef<WebSocket | null>(null)

  // Keep socketRef in sync with socket state
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const TERMINAL_PRELUDE = '\u001b[1m\u001b[33mcontainer@pterodactyl~ \u001b[0m'

  // Basic xterm color theme
  const theme = {
    background: '#000000',
    cursor: 'transparent',
    black: '#000000',
    red: '#E54B4B',
    green: '#9ECE58',
    yellow: '#FAED70',
    blue: '#396FE2',
    magenta: '#BB80B3',
    cyan: '#2DDAFD',
    white: '#d0d0d0',
    brightBlack: 'rgba(255, 255, 255, 0.2)',
    brightRed: '#FF5370',
    brightGreen: '#C3E88D',
    brightYellow: '#FFCB6B',
    brightBlue: '#82AAFF',
    brightMagenta: '#C792EA',
    brightCyan: '#89DDFF',
    brightWhite: '#ffffff',
    selection: '#FAF089',
  }

  // --- HELPER: write or buffer
  const writeToTerminal = (fullLine: string) => {
    if (terminalInstance.current) {
      terminalInstance.current.writeln(fullLine)
    } else {
      pendingLines.current.push(fullLine)
    }
  }

  // Flush buffered lines
  const flushPendingLines = () => {
    if (!terminalInstance.current) return
    pendingLines.current.forEach((line) =>
      terminalInstance.current.writeln(line)
    )
    pendingLines.current = []
  }

  // --- Fetch websocket token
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
    
    console.log(`[DEBUG] Got new token expiring at: ${new Date(JSON.parse(atob(data.data.token.split('.')[1])).exp * 1000).toLocaleTimeString()}`)
    return { token: data.data.token, socket: data.data.socket }
  }

  // Connect to websocket with a new token
  const connectToWebsocket = useCallback((uuid: string) => {
    // If we have a socket, close it
    if (socketRef.current) {
      socketRef.current.close()
    }
    
    setSocket(null)

    // We'll fetch a brand new token & socket URL, then connect
    fetchWebsocketToken(uuid)
      .then((tokenData) => {
        if (!tokenData) return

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
          // Attempt reconnect after a delay
          setTimeout(() => {
            if (server) connectToWebsocket(uuid)
          }, 5000)
        }

        ws.onerror = (err) => {
          console.error('[DEBUG] Socket error:', err)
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
      })
  }, [server])

  // --- Update token with fix for React's closure behavior
  const updateToken = useCallback(async (uuid: string) => {
    // If we're already in the process of updating token, don't do it again
    if (updatingTokenRef.current) {
      console.log('[DEBUG] Already updating token, skipping');
      return;
    }
    
    updatingTokenRef.current = true;
    console.log('[DEBUG] Updating token (refreshing) ...');

    try {
      const newTokenData = await fetchWebsocketToken(uuid);
      console.log('[DEBUG] Token fetched successfully');
      
      // CRITICAL: Get the current socket from ref, not from closure
      // The socket variable in closure might be stale due to React's closure behavior
      const currentSocket = socketRef.current;

      if (currentSocket && currentSocket.readyState === WebSocket.OPEN) {
        console.log('[DEBUG] Socket is open, sending auth with new token');
        
        // Create the auth message
        const authMessage = JSON.stringify({ 
          event: 'auth', 
          args: [newTokenData.token] 
        });
        
        // Send the auth message
        try {
          currentSocket.send(authMessage);
          console.log('[DEBUG] Auth event sent successfully with new token');
        } catch (sendError) {
          console.error('[DEBUG] Error sending auth message:', sendError);
          connectToWebsocket(uuid);
        }
      } else {
        console.log('[DEBUG] Socket not available or not open, creating new connection');
        connectToWebsocket(uuid);
      }
    } catch (err) {
      console.error('[DEBUG] Failed to update token:', err);
      
      if (server) {
        console.log('[DEBUG] Reconnecting after token fetch error');
        connectToWebsocket(uuid);
      }
    } finally {
      // Release the lock after a delay
      setTimeout(() => {
        updatingTokenRef.current = false;
        console.log('[DEBUG] Token update lock released');
      }, 1000);
    }
  }, [server, connectToWebsocket]);

  // Handle socket messages
  const handleOnMessage = useCallback((event: MessageEvent, uuid: string, ws: WebSocket) => {
    try {
      const data = JSON.parse(event.data)
      const evt = data.event
      const args = data.args || []

      // Log all messages for debugging
      if (debugRef.current) {
        console.log(`[DEBUG] Received socket event: ${evt}`, args)
      }

      if (evt === 'auth success') {
        setConnected(true)
        console.log('[DEBUG] Authentication successful!')
        ws.send(JSON.stringify({ event: SocketRequest.SEND_LOGS }))
        return
      }

      switch (evt) {
        case SocketEvent.STATUS:
          handlePowerChangeEvent(args[0])
          break

        case SocketEvent.CONSOLE_OUTPUT:
        case SocketEvent.INSTALL_OUTPUT:
        case SocketEvent.TRANSFER_LOGS:
          if (Array.isArray(args)) {
            args.forEach((line: string) => {
              const processed = line.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
              writeToTerminal(processed)
            })
          } else if (typeof args === 'string') {
            const processed = args.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
            writeToTerminal(processed)
          }
          break

        case SocketEvent.TRANSFER_STATUS:
          // Handle transfer status
          if (args[0] && !['starting', 'success'].includes(args[0])) {
            console.log('[DEBUG] Transfer status -> forcing reconnect to new node.')
            ws.close()
            setSocket(null)
            socketRef.current = null
            setConnected(false)
            connectToWebsocket(uuid)
          }
          break

        case SocketEvent.DAEMON_MESSAGE:
          const daemonMsg = (args[0] || '').replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
          writeToTerminal(TERMINAL_PRELUDE + daemonMsg)
          break

        case SocketEvent.DAEMON_ERROR:
          const errorLine = (args[0] || '').replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
          writeToTerminal(
            TERMINAL_PRELUDE + '\u001b[1m\u001b[41m' + errorLine
          )
          break

        // Handle token events - THIS IS THE KEY PART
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
          if (reconnectErrors.some(r => errorMsg.includes(r))) {
            console.log('[DEBUG] Recognized JWT error, attempting token refresh')
            updateToken(uuid)
          } else {
            setConnected(false)
            setError('There was an error validating the credentials for the websocket. Please refresh the page.')
          }
          break

        default:
          // Some event we haven't explicitly handled
          break
      }
    } catch (ex) {
      console.warn('[DEBUG] Failed to parse incoming websocket message.', ex)
    }
  }, [updateToken, connectToWebsocket])

  // Handle power change events
  const handlePowerChangeEvent = (state: string) => {
    if (!state) return
    setServerState((prev) => ({ ...prev, status: state as any }))
    writeToTerminal(
      TERMINAL_PRELUDE + 'Server marked as ' + state + '...\u001b[0m'
    )
  }

  // --- DATA FETCH
  useEffect(() => {
    if (fetchedServerIdRef.current === serverId) return
    fetchedServerIdRef.current = serverId

    async function fetchServerDetails() {
      try {
        const res = await fetch(
          `https://panel.furweb.com/api/client/servers/${serverId}`,
          {
            credentials: 'include',
          }
        )
        if (!res.ok) throw new Error('Failed to fetch server details.')
        const data = await res.json()
        setServer(data)
        setServerState((prev) => ({
          ...prev,
          isInstalling: data.attributes.is_installing,
          isTransferring: data.attributes.is_transferring,
          isNodeUnderMaintenance: data.attributes.is_node_under_maintenance,
        }))

        // Then connect
        connectToWebsocket(data.attributes.uuid)
        setLoading(false)
      } catch (err: any) {
        console.error(err)
        setError(
          err?.message || 'Failed to load server or establish connection'
        )
        setLoading(false)
      }
    }

    fetchServerDetails()
  }, [serverId, connectToWebsocket])

  // --- XTERM SETUP
  useEffect(() => {
    if (!terminalRef.current || terminalInitialized.current || !connected)
      return

    terminalInitialized.current = true

    let ro: ResizeObserver | null = null

    const setupTerminal = async () => {
      try {
        const xtermModule = await import('xterm')
        const fitAddonModule = await import('xterm-addon-fit')
        const searchAddonModule = await import('xterm-addon-search')
        const webLinksAddonModule = await import('xterm-addon-web-links')

        const { Terminal } = xtermModule
        const { FitAddon } = fitAddonModule
        const { SearchAddon } = searchAddonModule
        const { WebLinksAddon } = webLinksAddonModule

        const terminal = new Terminal({
          disableStdin: true,
          cursorBlink: false,
          allowTransparency: true,
          fontSize: 12,
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          rows: 30,
          theme: theme,
        })

        const fit = new FitAddon()
        fitAddon.current = fit

        terminal.loadAddon(fit)
        terminal.loadAddon(new SearchAddon())
        terminal.loadAddon(new WebLinksAddon())

        terminal.open(terminalRef.current)
        fit.fit()

        terminalInstance.current = terminal
        // Hide cursor with an escape sequence
        terminal.write('\x1b[?25l')

        // Process any pending lines
        flushPendingLines()

        if (terminalRef.current && 'ResizeObserver' in window) {
          ro = new ResizeObserver(() => {
            if (terminalInstance.current && fitAddon.current) {
              fitAddon.current.fit()
            }
          })
          ro.observe(terminalRef.current)
        }
      } catch (ex) {
        console.error('Failed to initialize xterm: ', ex)
      }
    }

    setupTerminal()

    return () => {
      if (ro) ro.disconnect()
      if (terminalInstance.current) {
        terminalInstance.current.dispose()
        terminalInstance.current = null
      }
    }
  }, [connected])

  // Cleanup on component unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.close()
      }
    }
  }, [])

  // --- COMMAND INPUT
  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      const newIndex = Math.min(historyIndex + 1, commandHistory.length - 1)
      setHistoryIndex(newIndex)
      setCommand(commandHistory[newIndex] || '')
      e.preventDefault()
    } else if (e.key === 'ArrowDown') {
      const newIndex = Math.max(historyIndex - 1, -1)
      setHistoryIndex(newIndex)
      setCommand(commandHistory[newIndex] || '')
    } else if (e.key === 'Enter') {
      sendCommand()
    }
  }

  const sendCommand = () => {
    // Use socketRef for more reliability
    const currentSocket = socketRef.current;
    if (!currentSocket || currentSocket.readyState !== WebSocket.OPEN) return;
    if (command.length === 0) return;

    setCommandHistory((prev) => [command, ...prev].slice(0, 32));
    setHistoryIndex(-1);

    currentSocket.send(
      JSON.stringify({
        event: SocketRequest.SEND_COMMAND,
        args: [command],
      })
    );

    setCommand('');
  }

  // --- POWER CONTROLS
  const sendPowerAction = (action: PowerAction) => {
    // Use socketRef for more reliability
    const currentSocket = socketRef.current;
    if (!currentSocket || currentSocket.readyState !== WebSocket.OPEN) return;
    
    currentSocket.send(
      JSON.stringify({ event: SocketRequest.SET_STATE, args: [action] })
    );
  }

  // --- RENDER
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  const { name, description } = server?.attributes || {}
  const { isInstalling, isTransferring, isNodeUnderMaintenance, status } =
    serverState
  const killable = status === 'stopping'

  return (
    <div className="p-6">
      {(isNodeUnderMaintenance || isInstalling || isTransferring) && (
        <Alert className="mb-4">
          <AlertDescription>
            {isNodeUnderMaintenance
              ? 'This servers node is under maintenance – all actions unavailable.'
              : isInstalling
              ? 'Server is installing – most actions are unavailable.'
              : 'Server is transferring – all actions are unavailable.'}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
        <div className="md:col-span-3">
          <h1 className="text-3xl font-bold mb-1">
            {name || `Server ${serverId}`}
          </h1>
          <p className="text-gray-500 line-clamp-2">
            {description || 'No description provided.'}
          </p>
        </div>

        <div className="flex space-x-2 items-end md:justify-end">
          <Button
            variant="default"
            className="flex-1"
            disabled={status !== 'offline' || isNodeUnderMaintenance}
            onClick={() => sendPowerAction('start')}
          >
            Start
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            disabled={!status || isNodeUnderMaintenance}
            onClick={() => sendPowerAction('restart')}
          >
            Restart
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            disabled={status === 'offline' || isNodeUnderMaintenance}
            onClick={() => sendPowerAction(killable ? 'kill' : 'stop')}
          >
            {killable ? 'Kill' : 'Stop'}
          </Button>
        </div>
      </div>

      <div className="relative">
        {!connected && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        )}

        <div className="bg-black text-white p-4 rounded-t-lg font-mono h-96 overflow-y-auto relative">
          <div ref={terminalRef} className="h-full w-full" />
        </div>

        <div className="relative">
          <Input
            type="text"
            placeholder="Type a command..."
            className="w-full p-2 border rounded-b-lg font-mono bg-gray-900 text-white focus:ring-2 focus:ring-blue-500"
            disabled={!connected || isNodeUnderMaintenance}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleCommandKeyDown}
          />
          <Button
            className="absolute right-2 top-1/2 transform -translate-y-1/2 py-1 px-2 h-8"
            disabled={!connected || isNodeUnderMaintenance}
            onClick={sendCommand}
          >
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Additional server stats, resource usage, etc. */}
        <div className="col-span-3 bg-gray-100 dark:bg-gray-800 p-4 rounded-lg">
          <h2 className="text-lg font-semibold mb-2">Server Statistics</h2>
          <p className="text-gray-500">
            Resource usage graphs or other details here.
          </p>
        </div>
      </div>
    </div>
  )
}