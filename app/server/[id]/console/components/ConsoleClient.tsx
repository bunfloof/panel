'use client'

import { useEffect, useRef, useState, useCallback, memo } from 'react'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ChevronRightIcon, ArrowDown } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { useServerStore } from '@/stores/serverStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { useRouter } from 'next/navigation'
import styles from './console.module.css'
import Anser from 'anser'

// URL regex pattern to detect URLs in console output
const URL_REGEX = /(https?:\/\/[^\s]+)/g

// Helper function to render text with clickable URLs
const renderTextWithLinks = (
  text: string,
  style: React.CSSProperties,
  key: string
) => {
  const parts = text.split(URL_REGEX)

  return parts.map((part, i) => {
    // Check if this part is a URL
    if (part.match(/^https?:\/\//)) {
      return (
        <a
          key={`${key}-${i}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.consoleLink}
          style={style}
        >
          {part}
        </a>
      )
    }

    // Regular text
    return part ? (
      <span key={`${key}-${i}`} style={style}>
        {part}
      </span>
    ) : null
  })
}

// Memoized console line component for performance
const ConsoleLine = memo(({ line }: { line: string; index: number }) => {
  try {
    const anserOutput = Anser.ansiToJson(line, {
      use_classes: true,
      remove_empty: true,
    })

    return (
      <div className={styles.consoleLine}>
        {anserOutput.map((part, i) => {
          const style: React.CSSProperties = {}
          const classNames: string[] = []

          // Add color classes if present
          if (part.fg && styles[part.fg]) {
            classNames.push(styles[part.fg])
          }
          if (part.bg && styles[part.bg]) {
            classNames.push(styles[part.bg])
          }

          // Add decoration classes
          if (part.decorations && part.decorations.length > 0) {
            part.decorations.forEach((d: string) => {
              if (styles[`ansi-${d}`]) {
                classNames.push(styles[`ansi-${d}`])
              }
            })
          }

          // Apply inline styles for decorations as fallback
          if (part.decoration) {
            if (part.decoration === 'bold') {
              style.fontWeight = 'bold'
            } else if (part.decoration === 'italic') {
              style.fontStyle = 'italic'
            } else if (part.decoration === 'underline') {
              style.textDecoration = 'underline'
            }
          }

          // Render text with clickable links
          const className =
            classNames.length > 0 ? classNames.join(' ') : undefined
          return (
            <span key={`part-${i}`} className={className} style={style}>
              {renderTextWithLinks(part.content, style, `part-${i}`)}
            </span>
          )
        })}
      </div>
    )
  } catch (error) {
    // Fallback: render plain text if parsing fails
    console.error('[DEBUG] Error parsing ANSI line:', error)
    return <div className={styles.consoleLine}>{line}</div>
  }
})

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

  const router = useRouter()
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
  const refreshTimerRef = useRef<NodeJS.Timeout | null>(null)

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
      // Use double requestAnimationFrame to ensure text wrapping is calculated
      // First RAF ensures DOM is updated, second ensures layout is complete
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

    // Consider at bottom if within 20 pixels
    const isAtBottom = scrollTop + clientHeight >= scrollHeight - 20

    return isAtBottom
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
      // Still check scroll position after new content
      handleScroll()
    }
  }, [consoleLines.length, scrollToBottom, handleScroll])

  // ResizeObserver to handle text wrapping and dynamic height changes
  useEffect(() => {
    if (!consoleRef.current) return

    const resizeObserver = new ResizeObserver(() => {
      // Only auto-scroll if we're supposed to be at the bottom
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

  // Auto-refresh logic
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

        {/* Console container */}
        <div
          className={`${styles.consoleWrapper} border border-gray-700 rounded-lg overflow-hidden relative`}
          style={{ backgroundColor: '#282A36' }}
        >
          {/* Loading overlay */}
          {!isConnected && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
              <Spinner size="lg" className="text-gray-300" />
            </div>
          )}

          {/* Console output */}
          <div className="relative">
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className={styles.consoleScrollContainer}
            >
              <div ref={consoleRef} className={styles.consoleContent}>
                {consoleLines.length === 0 ? (
                  <div
                    className={styles.consoleLine}
                    style={{ color: '#6b7280' }}
                  >
                    Waiting for console output...
                  </div>
                ) : (
                  consoleLines.map((line, index) => (
                    <ConsoleLine key={index} line={line} index={index} />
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
                  backgroundColor: '#44475a',
                  borderColor: '#4b5563',
                  color: '#F8F8F2',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#4b5563'
                  e.currentTarget.style.borderColor = '#6b7280'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#44475a'
                  e.currentTarget.style.borderColor = '#4b5563'
                }}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Command input */}
          <div
            className="border-t flex items-stretch"
            style={{ backgroundColor: '#282a36', borderTopColor: '#6272A4' }}
          >
            <div className="flex-1 p-2 flex items-center space-x-2">
              <div
                className="flex items-center font-mono text-sm"
                style={{
                  color: isInputFocused ? '#1ef956' : '#6272a4',
                  transition: 'color 0.2s ease-in-out',
                }}
              >
                <ChevronRightIcon
                  className={`h-4 w-4 mr-1 ${
                    isInputFocused ? styles.chevronPulsing : ''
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
                className="flex-1 bg-transparent font-mono text-sm outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  color: '#F8F8F2',
                }}
              />
              <style jsx>{`
                input::placeholder {
                  color: #6272a4;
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
                backgroundColor: command.length > 0 ? '#44475a' : '#282a36',
                borderColor: command.length > 0 ? '#4b5563' : '#6272A4',
                color: command.length > 0 ? '#1ef956' : '#6272a4',
                transition: 'all 0.2s ease-in-out',
              }}
              onMouseEnter={(e) => {
                if (command.length > 0) {
                  e.currentTarget.style.backgroundColor = '#4b5563'
                  e.currentTarget.style.borderColor = '#6b7280'
                }
              }}
              onMouseLeave={(e) => {
                if (command.length > 0) {
                  e.currentTarget.style.backgroundColor = '#44475a'
                  e.currentTarget.style.borderColor = '#4b5563'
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
