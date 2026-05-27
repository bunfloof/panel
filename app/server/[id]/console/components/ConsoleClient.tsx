'use client'

import { useEffect, useRef, useState, useCallback, memo } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon, ArrowDown } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { useServerStore } from '@/stores/serverStore'
import { useConsoleStore } from '@/stores/consoleStore'
import {
  useConsoleSettingsStore,
  ThemeColors,
  ConsoleTheme,
  CONSOLE_THEMES,
} from '@/stores/consoleSettingsStore'
import { useSearchParams } from 'next/navigation'
import { ConsoleToolbar } from './ConsoleToolbar'
import Anser from 'anser'

// URL regex pattern to detect URLs in console output
const URL_REGEX = /(https?:\/\/[^\s]+)/g

// Helper function to generate ANSI color style based on theme
const getAnsiColorStyle = (
  colorName: string,
  themeColors: ThemeColors,
  isBg: boolean = false
): React.CSSProperties => {
  const colorMap: Record<string, keyof ThemeColors> = {
    'ansi-black': 'black',
    'ansi-red': 'red',
    'ansi-green': 'green',
    'ansi-yellow': 'yellow',
    'ansi-blue': 'blue',
    'ansi-magenta': 'magenta',
    'ansi-cyan': 'cyan',
    'ansi-white': 'white',
    'ansi-bright-black': 'brightBlack',
    'ansi-bright-red': 'brightRed',
    'ansi-bright-green': 'brightGreen',
    'ansi-bright-yellow': 'brightYellow',
    'ansi-bright-blue': 'brightBlue',
    'ansi-bright-magenta': 'brightMagenta',
    'ansi-bright-cyan': 'brightCyan',
    'ansi-bright-white': 'brightWhite',
  }

  const colorKey = colorMap[colorName]
  if (colorKey && themeColors[colorKey]) {
    return isBg
      ? { backgroundColor: themeColors[colorKey] as string }
      : { color: themeColors[colorKey] as string }
  }
  return {}
}

// Helper function to render text with clickable URLs
const renderTextWithLinks = (
  text: string,
  style: React.CSSProperties,
  key: string
) => {
  const parts = text.split(URL_REGEX)

  return parts.map((part, i) => {
    if (part.match(/^https?:\/\//)) {
      return (
        <a
          key={`${key}-${i}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            ...style,
            textDecoration: 'underline',
            cursor: 'pointer',
            transition: 'opacity 0.2s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          {part}
        </a>
      )
    }

    return part ? (
      <span key={`${key}-${i}`} style={style}>
        {part}
      </span>
    ) : null
  })
}

// Memoized console line component for performance
const ConsoleLine = memo(
  ({
    line,
    themeColors,
  }: {
    line: string
    index: number
    themeColors: ThemeColors
  }) => {
    try {
      const anserOutput = Anser.ansiToJson(line, {
        use_classes: true,
        remove_empty: true,
      })

      return (
        <div
          style={{
            userSelect: 'text',
            WebkitUserSelect: 'text',
            padding: 0,
            margin: 0,
            cursor: 'text',
          }}
        >
          {anserOutput.map((part, i) => {
            const style: React.CSSProperties = {}

            // Apply theme-based colors
            if (part.fg) {
              Object.assign(
                style,
                getAnsiColorStyle(part.fg, themeColors, false)
              )
            }
            if (part.bg) {
              Object.assign(
                style,
                getAnsiColorStyle(part.bg, themeColors, true)
              )
            }

            // Apply inline styles for decorations
            if (part.decoration) {
              if (part.decoration === 'bold') style.fontWeight = 'bold'
              else if (part.decoration === 'italic') style.fontStyle = 'italic'
              else if (part.decoration === 'underline')
                style.textDecoration = 'underline'
            }

            if (part.decorations && part.decorations.length > 0) {
              part.decorations.forEach((d: string) => {
                if (d === 'bold') style.fontWeight = 'bold'
                else if (d === 'italic') style.fontStyle = 'italic'
                else if (d === 'underline') style.textDecoration = 'underline'
              })
            }

            return (
              <span key={`part-${i}`} style={style}>
                {renderTextWithLinks(part.content, style, `part-${i}`)}
              </span>
            )
          })}
        </div>
      )
    } catch (error) {
      console.error('[DEBUG] Error parsing ANSI line:', error)
      return <div style={{ color: themeColors.foreground }}>{line}</div>
    }
  }
)

ConsoleLine.displayName = 'ConsoleLine'

function ConsoleClientInner() {
  const { server, status, isConnected, fetchServer } = useServerStore()
  const {
    command,
    setCommand,
    navigateHistory,
    sendCommand: originalSendCommand,
    consoleLines,
    setServerId,
  } = useConsoleStore()

  const { fontSize, zoom, isFullscreen, getThemeColors, setFullscreen, theme } =
    useConsoleSettingsStore()

  // Preview theme state for live preview when hovering over theme options
  const [previewTheme, setPreviewTheme] = useState<ConsoleTheme | null>(null)

  // Use preview theme colors if hovering, otherwise use the actual theme
  const themeColors = previewTheme
    ? CONSOLE_THEMES[previewTheme]
    : getThemeColors()

  const searchParams = useSearchParams()
  const serverId = server?.uuid as string

  // Check if this is a popup window (opened with ?popup=true)
  const isPopupWindow = searchParams?.get('popup') === 'true'

  // Auto-enable fullscreen in popup mode
  useEffect(() => {
    if (isPopupWindow && !isFullscreen) {
      setFullscreen(true)
    }
  }, [isPopupWindow, isFullscreen, setFullscreen])

  // Load server-specific command history from localStorage
  useEffect(() => {
    if (serverId) {
      setServerId(serverId)
    }
  }, [serverId, setServerId])

  // Console refs
  const consoleRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null)
  const consoleWrapperRef = useRef<HTMLDivElement>(null)

  // State tracking
  const [isAtBottom, setIsAtBottom] = useState(true)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)
  const [isInputFocused, setIsInputFocused] = useState(false)
  const shouldAutoScrollRef = useRef(true)

  // Update ref when state changes
  useEffect(() => {
    shouldAutoScrollRef.current = shouldAutoScroll
  }, [shouldAutoScroll])

  // Scroll to bottom
  const scrollToBottom = useCallback(() => {
    if (scrollContainerRef.current) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop =
              scrollContainerRef.current.scrollHeight
            setIsAtBottom(true)
            setShouldAutoScroll(true)
          }
        })
      })
    }
  }, [])

  // Check if at bottom
  const checkIfAtBottom = useCallback(() => {
    if (!scrollContainerRef.current) return true

    const scrollTop = scrollContainerRef.current.scrollTop
    const scrollHeight = scrollContainerRef.current.scrollHeight
    const clientHeight = scrollContainerRef.current.clientHeight

    return scrollTop + clientHeight >= scrollHeight - 20
  }, [])

  // Handle scroll
  const handleScroll = useCallback(() => {
    const atBottom = checkIfAtBottom()
    setIsAtBottom(atBottom)
    setShouldAutoScroll(atBottom)
  }, [checkIfAtBottom])

  // Auto-scroll when new lines are added
  useEffect(() => {
    if (shouldAutoScrollRef.current && consoleLines.length > 0) {
      scrollToBottom()
    } else {
      handleScroll()
    }
  }, [consoleLines.length, scrollToBottom, handleScroll])

  // ResizeObserver to handle text wrapping and dynamic height changes
  useEffect(() => {
    if (!consoleRef.current) return

    const resizeObserver = new ResizeObserver(() => {
      if (shouldAutoScrollRef.current && scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop =
          scrollContainerRef.current.scrollHeight
      }
    })

    resizeObserver.observe(consoleRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [])

  // Send command with auto-scroll
  const sendCommand = useCallback(() => {
    originalSendCommand()
    setShouldAutoScroll(true)
    setTimeout(() => scrollToBottom(), 50)
  }, [originalSendCommand, scrollToBottom])

  // Auto-refresh logic: while the server is in a conflict state and our websocket is
  // not yet authenticated (e.g. non-admins getting 409 during install / restore), poll
  // the REST API so the store's `isInstalling` / status flags update. The reactive store
  // bindings will then automatically hide the screenblock / badge — we deliberately do
  // NOT call router.refresh() here, which would tear down the whole route and wipe the
  // console buffer.
  useEffect(() => {
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current)
      refreshTimerRef.current = null
    }

    const isInstalling = server?.isInstalling || false
    const isRestoringBackup = status === 'restoring_backup'

    if ((isInstalling || isRestoringBackup) && !isConnected) {
      refreshTimerRef.current = setInterval(async () => {
        if (useServerStore.getState().isConnected) {
          clearInterval(refreshTimerRef.current!)
          refreshTimerRef.current = null
          return
        }

        const serverInfo = await fetchServer(serverId)
        const isNowInstalling = serverInfo?.isInstalling || false
        const isNowRestoringBackup =
          useServerStore.getState().status === 'restoring_backup'

        if (!isNowInstalling && !isNowRestoringBackup) {
          clearInterval(refreshTimerRef.current!)
          refreshTimerRef.current = null
        }
      }, 5000)
    }

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
    }
  }, [server?.isInstalling, status, serverId, fetchServer, isConnected])

  // Input handlers
  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      navigateHistory('up')
      e.preventDefault()
    } else if (e.key === 'ArrowDown') {
      navigateHistory('down')
    } else if (e.key === 'Enter' && command.length > 0) {
      sendCommand()
    } else if (e.key === 'Escape' && isFullscreen) {
      setFullscreen(false)
    }
  }

  // Handle fullscreen toggle with escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setFullscreen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isFullscreen, setFullscreen])

  // Popup window handler - opens the same page in a new window with fullscreen mode
  const handlePopout = useCallback(() => {
    const width = 1000
    const height = 700
    const left = window.screenX + (window.outerWidth - width) / 2
    const top = window.screenY + (window.outerHeight - height) / 2

    // Open the same console URL with ?popup=true to trigger fullscreen mode
    const currentUrl = window.location.pathname
    window.open(
      `${currentUrl}?popup=true`,
      'ConsolePopup',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=no,status=no,toolbar=no,menubar=no,location=no`
    )
  }, [])

  const { isInstalling, isTransferring, isNodeUnderMaintenance } = server || {}

  // Calculate effective font size with zoom
  const effectiveFontSize = fontSize * (zoom / 100)

  // Fullscreen styles
  const fullscreenStyles: React.CSSProperties = isFullscreen
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        margin: 0,
        borderRadius: 0,
      }
    : {}

  // Scrollbar styles for the current theme
  const scrollbarStyles = `
    .console-scroll-container::-webkit-scrollbar {
      background: none;
      width: 10px;
      height: 10px;
    }
    .console-scroll-container::-webkit-scrollbar-thumb {
      border: solid 0 rgb(0 0 0 / 0%);
      border-right-width: 1px;
      border-left-width: 1px;
      border-radius: 4px;
      box-shadow: inset 0 0 0 1px ${themeColors.border}, inset 0 0 0 4px ${themeColors.buttonBg};
    }
    .console-scroll-container::-webkit-scrollbar-thumb:hover {
      box-shadow: inset 0 0 0 1px ${themeColors.buttonHover}, inset 0 0 0 4px ${themeColors.border};
    }
    .console-scroll-container::-webkit-scrollbar-track-piece {
      margin: 4px 0;
    }
    .console-scroll-container::-webkit-scrollbar-thumb:horizontal {
      border-right-width: 0;
      border-left-width: 0;
      border-top-width: 4px;
      border-bottom-width: 4px;
      border-radius: 4px 9px;
    }
    .console-scroll-container::-webkit-scrollbar-corner {
      background: transparent;
    }
    .console-input::placeholder {
      color: ${themeColors.comment};
    }
  `

  return (
    <div className="flex w-full">
      <style>{scrollbarStyles}</style>
      <div className="w-full">
        {/* Alert for server state */}
        {!isFullscreen &&
          (isNodeUnderMaintenance || isInstalling || isTransferring) && (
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

        {/* Console container */}
        <div
          ref={consoleWrapperRef}
          className={`border rounded-lg overflow-hidden relative ${
            isFullscreen ? 'flex flex-col' : ''
          }`}
          style={{
            backgroundColor: themeColors.background,
            borderColor: themeColors.border,
            ...fullscreenStyles,
          }}
        >
          {/* Toolbar */}
          <ConsoleToolbar
            isConnected={isConnected}
            themeColors={themeColors}
            onPopout={!isPopupWindow ? handlePopout : undefined}
            isPopupWindow={isPopupWindow}
            onPreviewTheme={setPreviewTheme}
          />

          {/* Loading overlay */}
          {!isConnected && (
            <div
              className="absolute inset-0 flex items-center justify-center z-10 rounded-lg"
              style={{
                backgroundColor: 'rgba(0,0,0,0.5)',
                top: '40px', // Below toolbar
              }}
            >
              <Spinner size="lg" className="text-gray-300" />
            </div>
          )}

          {/* Console output */}
          <div className={`relative ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="console-scroll-container overflow-y-auto overflow-x-auto p-2 h-full"
              style={{
                height: isFullscreen ? '100%' : '600px',
                backgroundColor: themeColors.background,
              }}
            >
              <div
                ref={consoleRef}
                style={{
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                  fontSize: `${effectiveFontSize}px`,
                  lineHeight: 1.1,
                  color: themeColors.foreground,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {consoleLines.length === 0 ? (
                  <div style={{ color: themeColors.comment }}>
                    Waiting for console output...
                  </div>
                ) : (
                  consoleLines.map((line, index) => (
                    <ConsoleLine
                      key={index}
                      line={line}
                      index={index}
                      themeColors={themeColors}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Scroll to bottom button */}
            {!isAtBottom && isConnected && (
              <Button
                onClick={scrollToBottom}
                size="sm"
                className="absolute bottom-4 right-4 h-8 w-8 p-0 shadow-lg z-20"
                variant="outline"
                style={{
                  backgroundColor: themeColors.buttonBg,
                  borderColor: themeColors.border,
                  color: themeColors.foreground,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor =
                    themeColors.buttonHover
                  e.currentTarget.style.borderColor = themeColors.buttonHover
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = themeColors.buttonBg
                  e.currentTarget.style.borderColor = themeColors.border
                }}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Command input */}
          <div
            className="border-t flex items-stretch"
            style={{
              backgroundColor: themeColors.inputBg,
              borderTopColor: themeColors.border,
            }}
          >
            <div className="flex-1 p-2 flex items-center space-x-2">
              <div
                className="flex items-center font-mono text-sm"
                style={{
                  color: isInputFocused
                    ? themeColors.accentColor
                    : themeColors.comment,
                  transition: 'color 0.2s ease-in-out',
                }}
              >
                <ChevronRightIcon
                  className={`h-4 w-4 mr-1 ${
                    isInputFocused ? 'animate-pulse' : ''
                  }`}
                />
              </div>
              <input
                type="text"
                placeholder="Type a command without the /"
                disabled={!isConnected || isNodeUnderMaintenance}
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                onKeyDown={handleCommandKeyDown}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => setIsInputFocused(false)}
                autoCorrect="off"
                autoCapitalize="none"
                className="console-input flex-1 bg-transparent font-mono text-sm outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  color: themeColors.foreground,
                  fontSize: `${effectiveFontSize}px`,
                }}
              />
            </div>
            <Button
              onClick={sendCommand}
              disabled={
                !isConnected || isNodeUnderMaintenance || command.length === 0
              }
              className="hidden sm:block font-mono text-sm px-4 rounded-none border-l"
              style={{
                backgroundColor:
                  command.length > 0
                    ? themeColors.buttonBg
                    : themeColors.inputBg,
                borderColor: themeColors.border,
                color:
                  command.length > 0
                    ? themeColors.accentColor
                    : themeColors.comment,
                transition: 'all 0.2s ease-in-out',
              }}
              onMouseEnter={(e) => {
                if (command.length > 0) {
                  e.currentTarget.style.backgroundColor =
                    themeColors.buttonHover
                }
              }}
              onMouseLeave={(e) => {
                if (command.length > 0) {
                  e.currentTarget.style.backgroundColor = themeColors.buttonBg
                }
              }}
            >
              Send
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ConsoleClient() {
  return <ConsoleClientInner />
}
