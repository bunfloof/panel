'use client'

import { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import 'xterm/css/xterm.css'
import { useServerStore } from '@/stores/serverStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { useRouter } from 'next/navigation'
import type { Terminal, ITerminalOptions, ITerminalAddon } from 'xterm'
import type { FitAddon } from 'xterm-addon-fit'
import { debounce } from 'lodash'

// ScrollDownHelperAddon implementation
class ScrollDownHelperAddon implements ITerminalAddon {
  private terminal: Terminal | null = null
  private isAtBottom: boolean = true
  private scrollListener: (() => void) | null = null
  private dataListener: (() => void) | null = null

  activate(terminal: Terminal): void {
    this.terminal = terminal

    // Track if we're at the bottom of the terminal
    this.scrollListener = () => {
      if (!this.terminal) return

      const buffer = this.terminal.buffer.active
      const scrollbackSize = buffer.baseY + buffer.cursorY
      const viewportY = buffer.viewportY

      this.isAtBottom = viewportY >= scrollbackSize - this.terminal.rows
    }

    // Auto-scroll on new data if we were at the bottom
    this.dataListener = () => {
      if (this.isAtBottom && this.terminal) {
        this.terminal.scrollToBottom()
      }
    }

    // Listen to scroll events
    this.terminal.onScroll(this.scrollListener)

    // Listen to data events (when new content is written)
    this.terminal.onData(this.dataListener)
    this.terminal.onLineFeed(this.dataListener)
  }

  dispose(): void {
    // Clean up listeners
    if (this.scrollListener) {
      this.scrollListener = null
    }
    if (this.dataListener) {
      this.dataListener = null
    }
    this.terminal = null
  }
}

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
  smoothScrollDuration: 0,
  // Additional read-only settings
  convertEol: true,
  screenReaderMode: false,
}

function ConsoleClientInner() {
  // Use our stores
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

  // Terminal refs for direct manipulation
  const containerRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<HTMLDivElement>(null)
  const terminalInstance = useRef<Terminal | null>(null)
  const fitAddon = useRef<FitAddon | null>(null)
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null)
  const previousStateRef = useRef<{
    isInstalling: boolean
    status: string | null
  }>({
    isInstalling: false,
    status: null,
  })
  const touchStartY = useRef<number | null>(null)

  const serverId = server?.uuid as string

  // Create terminal instance with useMemo to prevent recreation
  const terminal = useMemo(() => {
    if (typeof window !== 'undefined') {
      const { Terminal } = require('xterm')
      return new Terminal({ ...terminalProps, rows: 30 } as any)
    }
    return null
  }, [])

  // Function to scroll terminal to bottom
  const scrollToBottom = () => {
    if (terminalInstance.current) {
      terminalInstance.current.scrollToBottom()
    }
  }

  // Wrapped sendCommand to always scroll to bottom after sending
  const sendCommand = () => {
    originalSendCommand()
    // Use setTimeout to ensure this runs after the command output starts rendering
    setTimeout(() => scrollToBottom(), 50)
  }

  // Setup console event handlers
  useEffect(() => {
    const cleanup = setupEventHandlers()
    return cleanup
  }, [setupEventHandlers])

  // Handle window resize with debounce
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

  // Auto-refresh when server state changes from installing/restoring to ready
  useEffect(() => {
    // Clear any existing timer
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current)
      refreshTimerRef.current = null
    }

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
  }, [server?.isInstalling, status, serverId, fetchServer, router, isConnected])

  // Initialize terminal
  useEffect(() => {
    if (
      !terminal ||
      !terminalRef.current ||
      !isConnected ||
      terminalInstance.current
    )
      return

    console.log('[DEBUG] Initializing terminal')

    const setupTerminal = async () => {
      try {
        const fitAddonModule = await import('xterm-addon-fit')
        const searchAddonModule = await import('xterm-addon-search')
        const webLinksAddonModule = await import('xterm-addon-web-links')

        const { FitAddon } = fitAddonModule
        const { SearchAddon } = searchAddonModule
        const { WebLinksAddon } = webLinksAddonModule

        const fit = new FitAddon()
        const searchAddon = new SearchAddon()
        const webLinksAddon = new WebLinksAddon()
        const scrollDownHelperAddon = new ScrollDownHelperAddon()

        fitAddon.current = fit

        terminal.loadAddon(fit)
        terminal.loadAddon(searchAddon)
        terminal.loadAddon(webLinksAddon)
        terminal.loadAddon(scrollDownHelperAddon)

        // Open terminal in the container
        terminal.open(terminalRef.current)
        fit.fit()

        // Disable all keyboard input - terminal is read-only on both desktop and mobile
        terminal.attachCustomKeyEventHandler(() => {
          // Block all keyboard input to the terminal (input goes through command box instead)
          return false
        })

        // Detect if this is a mobile/touch device
        const isMobile =
          'ontouchstart' in window || navigator.maxTouchPoints > 0

        if (isMobile) {
          // Mobile: Make terminal completely non-interactive
          const terminalCanvas = terminalRef.current?.querySelector('canvas')
          if (terminalCanvas) {
            terminalCanvas.setAttribute('tabindex', '-1')
            terminalCanvas.style.pointerEvents = 'none'
          }

          // Disable focus on terminal elements for mobile
          const terminalElements = terminalRef.current?.querySelectorAll(
            '.xterm-screen, .xterm-helper-textarea'
          )
          terminalElements?.forEach((element) => {
            ;(element as HTMLElement).setAttribute('tabindex', '-1')
            ;(element as HTMLElement).style.pointerEvents = 'none'
          })
        } else {
          // Desktop: Allow text selection but disable input
          const terminalCanvas = terminalRef.current?.querySelector('canvas')
          if (terminalCanvas) {
            terminalCanvas.setAttribute('tabindex', '-1')
            // Don't disable pointer events on canvas for desktop - allow text selection
          }

          // Allow interaction with text content on desktop
          const helperTextarea = terminalRef.current?.querySelector(
            '.xterm-helper-textarea'
          )
          if (helperTextarea) {
            ;(helperTextarea as HTMLElement).setAttribute('tabindex', '-1')
            ;(helperTextarea as HTMLElement).style.pointerEvents = 'none'
          }
        }

        // Mobile-only touch handling - disable text selection completely on mobile
        if (isMobile) {
          const viewportElement =
            terminalRef.current?.querySelector('.xterm-viewport')
          if (viewportElement) {
            // Disable text selection on all touch events for mobile
            viewportElement.addEventListener(
              'touchstart',
              (e: Event) => {
                const touchEvent = e as TouchEvent
                touchStartY.current = touchEvent.touches[0].clientY
                // Prevent text selection from starting
                e.preventDefault()
              },
              { passive: false }
            )

            viewportElement.addEventListener(
              'touchmove',
              (e: Event) => {
                // Always prevent default to avoid text selection
                e.preventDefault()
              },
              { passive: false }
            )

            viewportElement.addEventListener(
              'touchend',
              (e: Event) => {
                touchStartY.current = null
                // Prevent text selection from completing
                e.preventDefault()
              },
              { passive: false }
            )
          }
        }

        // Store the terminal instance
        terminalInstance.current = terminal
        setTerminal(terminal)
        setTerminalReady(true)
      } catch (error) {
        console.error('[DEBUG] Failed to initialize terminal:', error)
      }
    }

    setupTerminal()

    return () => {
      if (terminalInstance.current) {
        terminalInstance.current.dispose()
        terminalInstance.current = null
        setTerminal(null)
        setTerminalReady(false)
      }
    }
  }, [terminal, isConnected, setTerminal, setTerminalReady])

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

  // Get server state values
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

        {/* Terminal container - matching Pterodactyl's structure */}
        <div className="pterodactyl-terminal relative">
          {/* Loading overlay */}
          {!isConnected && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
              <Spinner size="lg" className="text-gray-300" />
            </div>
          )}

          {/* Terminal container */}
          <div
            ref={containerRef}
            className="pterodactyl-container rounded-t-lg"
          >
            <div className="h-full">
              <div ref={terminalRef} id="pterodactyl-terminal" />
            </div>
          </div>

          {/* Command input */}
          <div className="relative">
            <input
              type="text"
              placeholder="Type a command..."
              className="pterodactyl-command-input"
              disabled={!isConnected || isNodeUnderMaintenance}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onKeyDown={handleCommandKeyDown}
              autoCorrect="off"
              autoCapitalize="none"
            />
            <div className="pterodactyl-command-icon">
              <ChevronRightIcon className="h-4 w-4" />
            </div>
          </div>
        </div>

        <style jsx>{`
          .pterodactyl-terminal {
            border-radius: 0.5rem;
            overflow: hidden;
            box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1),
              0 1px 2px 0 rgba(0, 0, 0, 0.06);
          }

          .pterodactyl-container {
            background-color: #000000;
            color: #d0d0d0;
            position: relative;
            height: 30rem;
          }

          #pterodactyl-terminal {
            height: 100%;
            overflow: hidden;
          }

          .pterodactyl-command-input {
            background-color: rgb(17 24 39);
            color: rgb(243 244 246);
            padding: 0.5rem 2.75rem 0.5rem 1rem;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
              'Liberation Mono', 'Courier New', monospace;
            font-size: 0.875rem;
            width: 100%;
            border: none;
            border-radius: 0 0 0.5rem 0.5rem;
            outline: none;
            transition: none;
          }

          .pterodactyl-command-input:focus {
            outline: none;
            box-shadow: none;
          }

          .pterodactyl-command-input:disabled {
            opacity: 0.5;
            cursor: not-allowed;
          }

          .pterodactyl-command-icon {
            position: absolute;
            right: 0.5rem;
            top: 50%;
            transform: translateY(-50%);
            color: rgb(243 244 246);
            pointer-events: none;
            transition: color 0.2s;
          }

          .pterodactyl-command-input:focus ~ .pterodactyl-command-icon {
            color: rgb(249 250 251);
            animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          }

          @keyframes pulse {
            0%,
            100% {
              opacity: 1;
            }
            50% {
              opacity: 0.5;
            }
          }

          /* Mobile-specific adjustments */
          @media (max-width: 640px) {
            .pterodactyl-container {
              height: 24rem;
            }
          }

          /* Critical xterm.js mobile fixes */
          :global(.xterm) {
            height: 100%;
          }

          :global(.xterm-viewport) {
            overflow-y: scroll !important;
            overflow-x: hidden !important;
            -webkit-overflow-scrolling: touch !important;
            overscroll-behavior: contain;
            scroll-behavior: auto !important;
            touch-action: pan-y;
          }

          :global(.xterm-screen) {
            -webkit-tap-highlight-color: transparent;
            touch-action: pan-y;
          }

          :global(.xterm-helper-textarea) {
            opacity: 0 !important;
            pointer-events: none !important;
          }

          /* Mobile: Disable canvas interaction, Desktop: Allow for text selection */
          @media (hover: none) and (pointer: coarse) {
            :global(.xterm canvas) {
              pointer-events: none !important;
            }

            :global(.xterm-screen) {
              pointer-events: none !important;
            }
          }

          /* Prevent scroll chaining to parent elements */
          :global(.xterm-viewport::-webkit-scrollbar) {
            width: 10px;
          }

          :global(.xterm-viewport::-webkit-scrollbar-track) {
            background: transparent;
          }

          :global(.xterm-viewport::-webkit-scrollbar-thumb) {
            background: rgba(255, 255, 255, 0.1);
            border-radius: 5px;
          }

          :global(.xterm-viewport::-webkit-scrollbar-thumb:hover) {
            background: rgba(255, 255, 255, 0.2);
          }

          /* Desktop: Allow text selection, Mobile: Disable it */

          /* Default desktop behavior - text selection enabled */
          :global(.xterm-rows) {
            -webkit-user-select: text;
            -moz-user-select: text;
            -ms-user-select: text;
            user-select: text;
            pointer-events: auto;
          }

          :global(.xterm) {
            -webkit-touch-callout: none;
            -webkit-tap-highlight-color: transparent;
          }

          /* Mobile/Touch devices: Disable text selection completely */
          @media (hover: none) and (pointer: coarse) {
            :global(.xterm) {
              -webkit-user-select: none !important;
              -moz-user-select: none !important;
              -ms-user-select: none !important;
              user-select: none !important;
              -webkit-touch-callout: none !important;
            }

            :global(.xterm-rows) {
              -webkit-user-select: none !important;
              -moz-user-select: none !important;
              -ms-user-select: none !important;
              user-select: none !important;
              -webkit-touch-callout: none !important;
              pointer-events: none !important;
            }
          }

          /* Always allow scrolling on the viewport */
          :global(.xterm-viewport) {
            pointer-events: auto !important;
          }

          /* Completely hide the terminal cursor */
          :global(.xterm-cursor-layer) {
            display: none !important;
          }

          :global(.xterm-cursor) {
            display: none !important;
            opacity: 0 !important;
          }

          :global(.xterm-cursor-block) {
            display: none !important;
          }

          :global(.xterm-cursor-underline) {
            display: none !important;
          }

          :global(.xterm-cursor-bar) {
            display: none !important;
          }
        `}</style>
      </div>
    </div>
  )
}

// Export with Suspense wrapper to match Pterodactyl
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
