'use client'

import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import 'xterm/css/xterm.css'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { useParams } from 'next/navigation'
import { useRouter } from 'next/navigation'

export default function ConsoleClient() {
  // Use our stores
  const { server, status, isConnected, fetchServer } = useServerStore()
  const { sendPowerAction } = useWebSocketStore()
  const {
    command,
    setCommand,
    navigateHistory,
    sendCommand,
    setTerminal,
    setTerminalReady,
    setupEventHandlers,
  } = useConsoleStore()
  const params = useParams()
  const router = useRouter()

  // Terminal refs for direct manipulation
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInitialized = useRef<boolean>(false)
  const terminalInstance = useRef<any>(null)
  const fitAddon = useRef<any>(null)
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null)
  const previousStateRef = useRef<{
    isInstalling: boolean
    status: string | null
  }>({
    isInstalling: false,
    status: null,
  })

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

  // Setup console event handlers
  useEffect(() => {
    const cleanup = setupEventHandlers()
    return cleanup
  }, [setupEventHandlers])

  // Auto-refresh when server state changes from installing/restoring to ready
  useEffect(() => {
    // Clear any existing timer
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current)
      refreshTimerRef.current = null
    }

    const serverId = params.id as string
    const isInstalling = server?.isInstalling || false
    const isRestoringBackup = status === 'restoring_backup'

    // Check if we're in a state that requires monitoring
    if (isInstalling || isRestoringBackup) {
      // Store current state for comparison
      previousStateRef.current = {
        isInstalling: isInstalling,
        status: status,
      }

      console.log(
        '[DEBUG] Server in installation/restoration state, starting status polling'
      )

      // If we already have a connection, don't start polling
      if (isConnected) {
        console.log(
          '[DEBUG] WebSocket already connected, skipping polling setup'
        )
        return
      }

      // Poll every 5 seconds to check if installation/restoration is complete
      refreshTimerRef.current = setInterval(async () => {
        // Stop polling if we have a connection now
        if (isConnected) {
          console.log('[DEBUG] WebSocket now connected, stopping polling')
          if (refreshTimerRef.current) {
            clearInterval(refreshTimerRef.current)
            refreshTimerRef.current = null
          }
          return
        }

        console.log(
          '[DEBUG] Polling server status during installation/restoration'
        )
        const serverInfo = await fetchServer(serverId)

        // Check if state changed from installing/restoring to ready
        const wasInstalling = previousStateRef.current.isInstalling
        const wasRestoringBackup =
          previousStateRef.current.status === 'restoring_backup'
        const isNowInstalling = serverInfo?.isInstalling || false
        const isNowRestoringBackup = status === 'restoring_backup'

        if (
          (wasInstalling || wasRestoringBackup) &&
          !isNowInstalling &&
          !isNowRestoringBackup
        ) {
          console.log(
            '[DEBUG] Server finished installing/restoring, checking connection status'
          )

          // Clear interval
          if (refreshTimerRef.current) {
            clearInterval(refreshTimerRef.current)
            refreshTimerRef.current = null
          }

          // Only refresh the page if not connected already
          if (!isConnected) {
            console.log(
              '[DEBUG] No active WebSocket connection, refreshing page'
            )
            router.refresh()
          } else {
            console.log(
              '[DEBUG] WebSocket already connected, skipping page refresh'
            )
          }
        } else {
          console.log('it never enters this conditional')
        }

        // Update previous state
        previousStateRef.current = {
          isInstalling: isNowInstalling,
          status: status,
        }
      }, 5000)
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
    }
  }, [server?.isInstalling, status, params.id, fetchServer, router])

  // Initialize terminal
  useEffect(() => {
    if (!terminalRef.current || terminalInitialized.current || !isConnected)
      return

    terminalInitialized.current = true
    console.log('[DEBUG] Initializing terminal')

    let resizeObserver: ResizeObserver | null = null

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

        // We can safely assert non-null here since the outer if condition already checks this
        const terminalElement = terminalRef.current as HTMLDivElement
        terminal.open(terminalElement)
        fit.fit()

        // Hide cursor with an escape sequence
        terminal.write('\x1b[?25l')

        // Store the terminal instance in both ref and state store
        terminalInstance.current = terminal
        setTerminal(terminal)
        setTerminalReady(true)

        // Setup resize observer
        if (terminalRef.current && 'ResizeObserver' in window) {
          resizeObserver = new ResizeObserver(() => {
            if (fitAddon.current) {
              fitAddon.current.fit()
            }
          })
          resizeObserver.observe(terminalRef.current)
        }
      } catch (error) {
        console.error('[DEBUG] Failed to initialize terminal:', error)
      }
    }

    setupTerminal()

    return () => {
      if (resizeObserver) resizeObserver.disconnect()

      if (terminalInstance.current) {
        terminalInstance.current.dispose()
        terminalInstance.current = null
        terminalInitialized.current = false
        setTerminal(null)
        setTerminalReady(false)
      }
    }
  }, [isConnected, setTerminal, setTerminalReady])

  // Input handlers
  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      navigateHistory('up')
      e.preventDefault()
    } else if (e.key === 'ArrowDown') {
      navigateHistory('down')
    } else if (e.key === 'Enter') {
      sendCommand()
    }
  }

  // Get server state values
  const { isInstalling, isTransferring, isNodeUnderMaintenance } = server || {}
  const killable = status === 'stopping'

  return (
    <div className="p-0">
      {/* Alert for server state */}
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

      {/* Power control buttons */}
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

      {/* Terminal */}
      <div className="relative">
        {/* Loading overlay */}
        {!isConnected && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
            <Spinner size="lg" className="text-gray-300" />
          </div>
        )}

        {/* Terminal container */}
        <div className="bg-black pl-1 pt-1 text-white font-mono h-120 sm:h-170 overflow-y-auto relative">
          <div ref={terminalRef} className="h-full w-full" />
        </div>

        {/* Command input */}
        <div className="relative">
          <Input
            type="text"
            placeholder="Type a command..."
            className="w-full p-2 border-0 rounded-none font-mono bg-gray-900 text-white focus:ring-0 focus:ring-offset-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
            disabled={!isConnected || isNodeUnderMaintenance}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleCommandKeyDown}
          />
          <Button
            className="absolute right-1 bg-gray-800 top-1/2 transform -translate-y-1/2 p-0 h-8 hover:bg-gray-700"
            disabled={!isConnected || isNodeUnderMaintenance}
            onClick={sendCommand}
          >
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
