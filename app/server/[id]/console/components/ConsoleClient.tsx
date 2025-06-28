'use client'

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  Suspense,
  useCallback,
} from 'react'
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

  // Scroll tracking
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

    // Consider at bottom if within 50 pixels (to account for last line)
    const isAtBottom = scrollTop + clientHeight >= scrollHeight - 50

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

        // Prevent xterm from handling right-click to allow browser context menu
        const preventRightClick = (e: MouseEvent) => {
          if (e.button === 2) {
            // Right mouse button
            e.stopImmediatePropagation()
          }
        }

        const allowContextMenu = (e: Event) => {
          e.stopImmediatePropagation()
        }

        // Apply to multiple elements to ensure it works
        const elementsToFix = [
          terminal.element,
          terminalElement,
          terminalElement.querySelector('.xterm-screen'),
          terminalElement.querySelector('canvas'),
        ].filter(Boolean)

        elementsToFix.forEach((el) => {
          el?.addEventListener('mousedown', preventRightClick, true)
          el?.addEventListener('mouseup', preventRightClick, true)
          el?.addEventListener('auxclick', preventRightClick, true) // For right/middle click
          el?.addEventListener('contextmenu', allowContextMenu, true)
        })

        // Override xterm's default right-click behavior after terminal is opened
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

        {/* Terminal container */}
        <div className={styles.terminal}>
          {/* Loading overlay */}
          {!isConnected && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
              <Spinner size="lg" className="text-gray-300" />
            </div>
          )}

          {/* Terminal */}
          <div ref={containerRef} className={styles.container}>
            <div className={styles.terminal_wrapper}>
              <div ref={terminalRef} />
            </div>

            {/* Scroll to bottom button - now inside container */}
            {!isAtBottom && isConnected && (
              <Button
                onClick={scrollToBottom}
                size="sm"
                className={`${styles.scroll_button} h-8 w-8 p-0 shadow-lg bg-gray-800/90 border border-gray-600 hover:bg-gray-700/90 text-gray-300 hover:text-white`}
                variant="outline"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Command input */}
          <div className={styles.command_wrapper}>
            <input
              type="text"
              placeholder="Type a command..."
              className={styles.command_input}
              disabled={!isConnected || isNodeUnderMaintenance}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleCommandKeyDown}
              autoCorrect="off"
              autoCapitalize="none"
            />
            <div className={styles.command_icon}>
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ConsoleClient() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-96">
          <Spinner size="lg" />
        </div>
      }
    >
      <ConsoleClientInner />
    </Suspense>
  )
}
