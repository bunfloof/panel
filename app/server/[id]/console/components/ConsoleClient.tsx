'use client'

import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon, ArrowDown } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import 'xterm/css/xterm.css'
import { useServerStore } from '@/stores/serverStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { useRouter } from 'next/navigation'
import type { Terminal, ITerminalOptions } from 'xterm'
import type { FitAddon } from 'xterm-addon-fit'
import { debounce } from 'lodash'
import styles from './console.module.css'

// Match Pterodactyl's terminal configuration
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

const terminalProps: ITerminalOptions = {
  disableStdin: true,
  cursorStyle: 'block',
  cursorBlink: false,
  allowTransparency: true,
  fontSize: 12,
  fontFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  theme: theme,
  scrollback: 1000,
  convertEol: true,
}

function ConsoleClientInner() {
  const { server, status, isConnected, fetchServer } = useServerStore()
  const {
    command,
    setCommand,
    navigateHistory,
    sendCommand: originalSendCommand,
    setTerminal,
    setTerminalReady,
    setupEventHandlers,
  } = useConsoleStore()

  const router = useRouter()

  // Terminal refs
  const containerRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstance = useRef<Terminal | null>(null)
  const fitAddon = useRef<FitAddon | null>(null)
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null)

  // State tracking
  const [isAtBottom, setIsAtBottom] = useState(false) // Start as false to test button
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)
  const shouldAutoScrollRef = useRef(true)

  // Update ref when state changes
  useEffect(() => {
    shouldAutoScrollRef.current = shouldAutoScroll
  }, [shouldAutoScroll])

  const serverId = server?.uuid as string

  // Create terminal instance
  const terminal = useMemo(() => {
    if (typeof window !== 'undefined') {
      const { Terminal } = require('xterm')
      return new Terminal(terminalProps)
    }
    return null
  }, [])

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    if (terminalInstance.current) {
      terminalInstance.current.scrollToBottom()
      setIsAtBottom(true)
      setShouldAutoScroll(true)
    }
  }, [])

  // Check if at bottom
  const checkIfAtBottom = useCallback(() => {
    if (!terminalInstance.current || !terminalRef.current) return true

    const viewport = terminalRef.current.querySelector('.xterm-viewport')
    if (!viewport) return true

    // Check if viewport is scrolled to bottom
    const scrollTop = viewport.scrollTop
    const scrollHeight = viewport.scrollHeight
    const clientHeight = viewport.clientHeight

    // Consider at bottom if within 10 pixels (to account for last line)
    const isAtBottom = scrollTop + clientHeight >= scrollHeight - 20

    return isAtBottom
  }, [])

  // Handle scroll
  const handleScroll = useCallback(() => {
    const atBottom = checkIfAtBottom()
    setIsAtBottom(atBottom)
    setShouldAutoScroll(atBottom)
  }, [checkIfAtBottom])

  // Send command with auto-scroll
  const sendCommand = useCallback(() => {
    originalSendCommand()
    setShouldAutoScroll(true)
    setTimeout(() => scrollToBottom(), 50)
  }, [originalSendCommand, scrollToBottom])

  // Setup event handlers
  useEffect(() => {
    const cleanup = setupEventHandlers()
    return cleanup
  }, [setupEventHandlers])

  // Handle window resize
  useEffect(() => {
    const handleResize = debounce(() => {
      if (terminalInstance.current && fitAddon.current) {
        fitAddon.current.fit()
      }
    }, 100)

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      handleResize.cancel()
    }
  }, [])

  // Auto-refresh logic (keeping your existing implementation)
  useEffect(() => {
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current)
      refreshTimerRef.current = null
    }

    const isInstalling = server?.isInstalling || false
    const isRestoringBackup = status === 'restoring_backup'

    if ((isInstalling || isRestoringBackup) && !isConnected) {
      refreshTimerRef.current = setInterval(async () => {
        if (isConnected) {
          clearInterval(refreshTimerRef.current!)
          refreshTimerRef.current = null
          return
        }

        const serverInfo = await fetchServer(serverId)
        const isNowInstalling = serverInfo?.isInstalling || false
        const isNowRestoringBackup = status === 'restoring_backup'

        if (!isNowInstalling && !isNowRestoringBackup && !isConnected) {
          clearInterval(refreshTimerRef.current!)
          refreshTimerRef.current = null
          router.refresh()
        }
      }, 5000)
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
    }
  }, [server?.isInstalling, status, serverId, fetchServer, router, isConnected])

  // Initialize terminal
  useEffect(() => {
    const terminalElement = terminalRef.current

    if (
      !terminal ||
      !terminalElement ||
      !isConnected ||
      terminalInstance.current
    )
      return

    const setupTerminal = async () => {
      try {
        // Import addons
        const { FitAddon } = await import('xterm-addon-fit')
        const { SearchAddon } = await import('xterm-addon-search')
        const { WebLinksAddon } = await import('xterm-addon-web-links')

        const fit = new FitAddon()
        const searchAddon = new SearchAddon()
        const webLinksAddon = new WebLinksAddon()

        fitAddon.current = fit

        // Load addons
        terminal.loadAddon(fit)
        terminal.loadAddon(searchAddon)
        terminal.loadAddon(webLinksAddon)

        // Open terminal
        terminal.open(terminalElement)

        // Set rows after opening
        terminal.resize(terminal.cols, 30)

        fit.fit()

        // Handle scroll events
        const viewportElement =
          terminalElement?.querySelector('.xterm-viewport')
        if (viewportElement) {
          viewportElement.addEventListener('scroll', handleScroll)
        }

        terminal.onScroll(() => handleScroll())

        // Auto-scroll on new data
        terminal.onLineFeed(() => {
          // Check if we should auto-scroll
          if (shouldAutoScrollRef.current) {
            setTimeout(() => scrollToBottom(), 50)
          }
          // Always check scroll position after new content
          setTimeout(() => handleScroll(), 100)
        })

        // Also handle general write events
        terminal.onWriteParsed(() => {
          setTimeout(() => handleScroll(), 100)
        })

        // Handle keyboard events (copy/paste support)
        terminal.attachCustomKeyEventHandler((e: KeyboardEvent) => {
          // Allow Ctrl+C/Cmd+C for copy
          if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
            document.execCommand('copy')
            return false
          }
          // Block all other keyboard input since terminal is read-only
          return false
        })

        // Override xterm's default right-click behavior to allow browser context menu
        terminal.options.rightClickSelectsWord = false

        // Store instance
        terminalInstance.current = terminal
        setTerminal(terminal)
        setTerminalReady(true)

        // Initial scroll check after terminal loads
        setTimeout(() => {
          const atBottom = checkIfAtBottom()
          setIsAtBottom(atBottom)
          // If there's already content and we're not at bottom, show the button
          if (terminal.buffer.active.baseY > 0 && atBottom) {
            scrollToBottom()
          }
        }, 500)
      } catch (error) {
        console.error('Failed to initialize terminal:', error)
      }
    }

    setupTerminal()

    return () => {
      if (terminalInstance.current) {
        // Clean up scroll event listener
        const viewportElement =
          terminalRef.current?.querySelector('.xterm-viewport')
        if (viewportElement) {
          viewportElement.removeEventListener('scroll', handleScroll)
        }

        terminalInstance.current.dispose()
        terminalInstance.current = null
        setTerminal(null)
        setTerminalReady(false)
      }
    }
  }, [
    terminal,
    isConnected,
    setTerminal,
    setTerminalReady,
    handleScroll,
    scrollToBottom,
  ])

  // Input handlers
  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      navigateHistory('up')
      e.preventDefault()
    } else if (e.key === 'ArrowDown') {
      navigateHistory('down')
    } else if (e.key === 'Enter' && command.length > 0) {
      sendCommand()
    }
  }

  const { isInstalling, isTransferring, isNodeUnderMaintenance } = server || {}

  return (
    <div className="flex w-full">
      <div className="w-full">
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

        {/* Terminal container - Fill available height */}
        <div
          className={`${styles.terminal} bg-black border border-gray-700 rounded-lg overflow-hidden relative flex flex-col`}
          style={{ height: 'calc(100vh - 280px)' }} // Account for header, nav, padding, and other elements
        >
          {/* Loading overlay */}
          {!isConnected && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
              <Spinner size="lg" className="text-gray-300" />
            </div>
          )}

          {/* Terminal - takes up available space */}
          <div
            ref={containerRef}
            className="relative p-2 flex-1 flex flex-col min-h-0"
          >
            <div
              ref={terminalRef}
              className={`${styles.terminalContainer} flex-1`}
            />

            {/* Scroll to bottom button - positioned absolutely at bottom right */}
            {!isAtBottom && isConnected && (
              <Button
                onClick={scrollToBottom}
                size="sm"
                className="absolute bottom-4 right-4 h-8 w-8 p-0 shadow-lg bg-gray-800/90 border border-gray-600 hover:bg-gray-700/90 text-gray-300 hover:text-white z-20"
                variant="outline"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Command input - always at bottom */}
          <div className="bg-gray-900 border-t border-gray-700 p-2 flex items-center space-x-2 flex-shrink-0">
            <div className="flex items-center text-secondary font-mono text-sm">
              <ChevronRightIcon className="h-4 w-4 mr-1" />
            </div>
            <input
              type="text"
              placeholder="Type a command..."
              disabled={!isConnected || isNodeUnderMaintenance}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleCommandKeyDown}
              autoCorrect="off"
              autoCapitalize="none"
              className="flex-1 bg-transparent text-white font-mono text-sm outline-none placeholder-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ConsoleClient() {
  return <ConsoleClientInner />
}
