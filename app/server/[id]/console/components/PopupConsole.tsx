'use client'

import { useEffect, useRef, useState, useCallback, memo } from 'react'
import { Button } from '@/components/ui/button'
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
import { ConsoleToolbar } from './ConsoleToolbar'
import Anser from 'anser'

// URL regex pattern to detect URLs in console output
const URL_REGEX = /(https?:\/\/[^\s]+)/g

// Helper function to generate ANSI color classes based on theme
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
          }}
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
        <div style={{ userSelect: 'text', padding: 0, margin: 0 }}>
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

            return (
              <span key={`part-${i}`} style={style}>
                {renderTextWithLinks(part.content, style, `part-${i}`)}
              </span>
            )
          })}
        </div>
      )
    } catch (error) {
      return <div style={{ color: themeColors.foreground }}>{line}</div>
    }
  }
)
ConsoleLine.displayName = 'ConsoleLine'

interface PopupConsoleProps {
  onClose?: () => void
}

export function PopupConsole({ onClose }: PopupConsoleProps) {
  const { server, isConnected } = useServerStore()
  const {
    command,
    setCommand,
    navigateHistory,
    sendCommand: originalSendCommand,
    consoleLines,
    setServerId,
  } = useConsoleStore()

  const { fontSize, zoom, getThemeColors } = useConsoleSettingsStore()

  // Preview theme state for live preview when hovering over theme options
  const [previewTheme, setPreviewTheme] = useState<ConsoleTheme | null>(null)

  // Use preview theme colors if hovering, otherwise use the actual theme
  const themeColors = previewTheme
    ? CONSOLE_THEMES[previewTheme]
    : getThemeColors()
  const serverId = server?.uuid as string

  // Load server-specific command history from localStorage
  useEffect(() => {
    if (serverId) {
      setServerId(serverId)
    }
  }, [serverId, setServerId])

  // Console refs
  const consoleRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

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

  const { isNodeUnderMaintenance } = server || {}

  // Calculate effective font size with zoom
  const effectiveFontSize = fontSize * (zoom / 100)

  return (
    <div
      className="h-screen w-screen flex flex-col"
      style={{ backgroundColor: themeColors.background }}
    >
      {/* Toolbar */}
      <ConsoleToolbar
        isConnected={isConnected}
        themeColors={themeColors}
        onPreviewTheme={setPreviewTheme}
      />

      {/* Console container */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Loading overlay */}
        {!isConnected && (
          <div
            className="absolute inset-0 flex items-center justify-center z-10"
            style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          >
            <Spinner size="lg" className="text-gray-300" />
          </div>
        )}

        {/* Console output */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-auto p-2"
          style={{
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
            className="absolute bottom-16 right-4 h-8 w-8 p-0 shadow-lg z-20"
            variant="outline"
            style={{
              backgroundColor: themeColors.buttonBg,
              borderColor: themeColors.border,
              color: themeColors.foreground,
            }}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
        )}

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
              <ChevronRightIcon className="h-4 w-4 mr-1" />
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
              className="flex-1 bg-transparent font-mono text-sm outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                color: themeColors.foreground,
                fontSize: `${effectiveFontSize}px`,
              }}
            />
            <style jsx>{`
              input::placeholder {
                color: ${themeColors.comment};
              }
            `}</style>
          </div>
          <Button
            onClick={sendCommand}
            disabled={
              !isConnected || isNodeUnderMaintenance || command.length === 0
            }
            className="hidden sm:block font-mono text-sm px-4 rounded-none border-l"
            style={{
              backgroundColor:
                command.length > 0 ? themeColors.buttonBg : themeColors.inputBg,
              borderColor:
                command.length > 0 ? themeColors.border : themeColors.border,
              color:
                command.length > 0
                  ? themeColors.accentColor
                  : themeColors.comment,
              transition: 'all 0.2s ease-in-out',
            }}
          >
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}
