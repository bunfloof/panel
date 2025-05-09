'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon } from 'lucide-react'
import 'xterm/css/xterm.css'
import {
  useWebSocket,
  SocketEvent,
  SocketRequest,
} from '@/app/WebSocketContext'
import { useServer } from '../ServerProvider'

export default function ConsoleClient() {
  // Use the WebSocket context
  const {
    connected,
    error: wsError,
    serverState,
    sendCommand,
    sendPowerAction,
    addListener,
    removeListener,
    sendRequest,
  } = useWebSocket()

  // Use server context
  const { server, loading, error: serverError } = useServer()

  const [command, setCommand] = useState('')
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)

  // --- References
  const pendingLines = useRef<string[]>([])
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstance = useRef<any>(null)
  const fitAddon = useRef<any>(null)
  const terminalInitialized = useRef<boolean>(false)
  const logsRequested = useRef<boolean>(false)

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
  const writeToTerminal = useCallback((fullLine: string) => {
    if (terminalInstance.current) {
      terminalInstance.current.writeln(fullLine)
    } else {
      pendingLines.current.push(fullLine)
    }
  }, [])

  // Flush buffered lines
  const flushPendingLines = useCallback(() => {
    if (!terminalInstance.current) return
    pendingLines.current.forEach((line) =>
      terminalInstance.current.writeln(line)
    )
    pendingLines.current = []
  }, [])

  // --- EVENT HANDLERS
  const handleConsoleOutput = useCallback(
    (args: string | string[]) => {
      if (Array.isArray(args)) {
        args.forEach((line: string) => {
          if (!line) return
          var processed = line.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
          writeToTerminal(processed)
        })
      } else if (typeof args === 'string') {
        const processed = args.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'

        writeToTerminal(processed)
      }
    },
    [writeToTerminal]
  )

  const handleDaemonMessage = useCallback(
    (message: string) => {
      if (!message) return
      const processed =
        TERMINAL_PRELUDE +
        message.replace(/(?:\r\n|\r|\n)$/im, '') +
        '\u001b[0m'
      writeToTerminal(processed)
    },
    [writeToTerminal]
  )

  const handleDaemonError = useCallback(
    (message: string) => {
      if (!message) return
      const processed =
        TERMINAL_PRELUDE +
        '\u001b[1m\u001b[41m' +
        message.replace(/(?:\r\n|\r|\n)$/im, '') +
        '\u001b[0m'
      writeToTerminal(processed)
    },
    [writeToTerminal]
  )

  const handleStatusChange = useCallback(
    (status: string) => {
      if (!status) return
      writeToTerminal(
        TERMINAL_PRELUDE + 'Server marked as ' + status + '...\u001b[0m'
      )
    },
    [writeToTerminal]
  )

  // Request logs when connected (but only once)
  useEffect(() => {
    if (connected && !logsRequested.current) {
      console.log('[DEBUG] Requesting logs from server')
      sendRequest(SocketRequest.SEND_LOGS, [])
      logsRequested.current = true
    }
  }, [connected, sendRequest])

  // Set up event listeners
  useEffect(() => {
    console.log('[DEBUG] Setting up console event listeners')

    // Register event listeners
    addListener(SocketEvent.CONSOLE_OUTPUT, handleConsoleOutput)
    addListener(SocketEvent.INSTALL_OUTPUT, handleConsoleOutput)
    addListener(SocketEvent.TRANSFER_LOGS, handleConsoleOutput)
    addListener(SocketEvent.DAEMON_MESSAGE, handleDaemonMessage)
    addListener(SocketEvent.DAEMON_ERROR, handleDaemonError)
    addListener(SocketEvent.STATUS, handleStatusChange)

    // Cleanup
    return () => {
      console.log('[DEBUG] Cleaning up console event listeners')
      removeListener(SocketEvent.CONSOLE_OUTPUT, handleConsoleOutput)
      removeListener(SocketEvent.INSTALL_OUTPUT, handleConsoleOutput)
      removeListener(SocketEvent.TRANSFER_LOGS, handleConsoleOutput)
      removeListener(SocketEvent.DAEMON_MESSAGE, handleDaemonMessage)
      removeListener(SocketEvent.DAEMON_ERROR, handleDaemonError)
      removeListener(SocketEvent.STATUS, handleStatusChange)
    }
  }, [
    addListener,
    removeListener,
    handleConsoleOutput,
    handleDaemonMessage,
    handleDaemonError,
    handleStatusChange,
  ])

  // --- XTERM SETUP
  useEffect(() => {
    if (!terminalRef.current || terminalInitialized.current || !connected)
      return

    terminalInitialized.current = true
    console.log('[DEBUG] Initializing terminal')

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
        terminalInitialized.current = false
      }
    }
  }, [connected, flushPendingLines])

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
      handleSendCommand()
    }
  }

  const handleSendCommand = () => {
    if (command.length === 0) return

    setCommandHistory((prev) => [command, ...prev].slice(0, 32))
    setHistoryIndex(-1)

    // Send the command via WebSocket context
    sendCommand(command)
    setCommand('')
  }

  // Show loading or error state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  // If there's an error, show it
  if (serverError || wsError) {
    return (
      <div className="p-6">
        <Alert variant="destructive">
          <AlertDescription>{serverError || wsError}</AlertDescription>
        </Alert>
      </div>
    )
  }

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

      <div className="flex space-x-2 items-end justify-end mb-4">
        <Button
          variant="default"
          className="flex-1 md:flex-none"
          disabled={status !== 'offline' || isNodeUnderMaintenance}
          onClick={() => sendPowerAction('start')}
        >
          Start
        </Button>
        <Button
          variant="outline"
          className="flex-1 md:flex-none"
          disabled={!status || isNodeUnderMaintenance}
          onClick={() => sendPowerAction('restart')}
        >
          Restart
        </Button>
        <Button
          variant="destructive"
          className="flex-1 md:flex-none"
          disabled={status === 'offline' || isNodeUnderMaintenance}
          onClick={() => sendPowerAction(killable ? 'kill' : 'stop')}
        >
          {killable ? 'Kill' : 'Stop'}
        </Button>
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
            onClick={handleSendCommand}
          >
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
