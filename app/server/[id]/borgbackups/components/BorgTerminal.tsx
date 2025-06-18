'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Terminal, Minimize2, Maximize2, ArrowDown } from 'lucide-react'

export default function BorgTerminal() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const { isOpen: sidebarOpen, isClient } = useSidebarStore()

  // Console state
  const [consoleHeight, setConsoleHeight] = useState(300)
  const [isConsoleVisible, setIsConsoleVisible] = useState(true)
  const [consoleOutput, setConsoleOutput] = useState<string[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [isAtBottom, setIsAtBottom] = useState(true)
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true)
  const [isMobile, setIsMobile] = useState(false)

  // Refs
  const resizeRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const keepaliveRef = useRef<NodeJS.Timeout | null>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Detect mobile/desktop for sidebar behavior
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Calculate console positioning based on sidebar state
  const consoleLeftOffset =
    isClient && sidebarOpen && !isMobile ? '256px' : '0px'

  // Resizer drag handling
  const startResize = (e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()

    const startY = e.clientY
    const startHeight = consoleHeight

    const handleMouseMove = (e: MouseEvent) => {
      const newHeight = startHeight - (e.clientY - startY)

      // Auto-close if dragged below threshold
      if (newHeight < 100) {
        setIsConsoleVisible(false)
        setConsoleHeight(300) // Reset to default height for next open
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        setIsResizing(false)
        return
      }

      // Otherwise constrain between min and max
      const constrainedHeight = Math.max(150, Math.min(600, newHeight))
      setConsoleHeight(constrainedHeight)
    }

    const handleMouseUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  // Check if user is at bottom of console
  const checkIfAtBottom = useCallback(() => {
    if (!scrollAreaRef.current) return false

    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current
    const threshold = 50 // pixels from bottom
    return scrollHeight - scrollTop - clientHeight < threshold
  }, [])

  // Handle scroll events
  const handleScroll = useCallback(() => {
    const atBottom = checkIfAtBottom()
    setIsAtBottom(atBottom)

    // If user scrolled up manually, disable auto-scroll
    if (!atBottom) {
      setShouldAutoScroll(false)
    } else {
      // Re-enable auto-scroll when user scrolled back to bottom
      setShouldAutoScroll(true)
    }
  }, [checkIfAtBottom])

  // Scroll to bottom function
  const scrollToBottom = useCallback(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
      setShouldAutoScroll(true)
      setIsAtBottom(true)
    }
  }, [])

  // WebSocket connection
  useEffect(() => {
    if (!server?.uuid || !server?.node || !user?.token) return

    const connectWebSocket = () => {
      try {
        // Use the node FQDN for the websocket connection with auth token
        const wsUrl = `wss://${server.sftpDetails.ip}:3041/live/${server.uuid}?token=${user.token}`
        const ws = new WebSocket(wsUrl)

        ws.onopen = () => {
          console.log('Borg console WebSocket connected')
          setIsConnected(true)
          setConsoleOutput((prev) => {
            const updated = [
              ...prev,
              `[${new Date().toLocaleTimeString()}] Connected to borg console`,
            ]
            return updated.length > 1000 ? updated.slice(-1000) : updated
          })

          // Send initial keepalive and set up interval
          ws.send('keepalive')
          keepaliveRef.current = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send('keepalive')
            }
          }, 30000) // Every 30 seconds
        }

        ws.onmessage = (event) => {
          const message = event.data
          setConsoleOutput((prev) => {
            const updated = [...prev, message]
            return updated.length > 1000 ? updated.slice(-1000) : updated
          })

          // Auto-scroll only if should auto scroll
          if (shouldAutoScroll && scrollAreaRef.current) {
            setTimeout(() => {
              if (scrollAreaRef.current) {
                scrollAreaRef.current.scrollTop =
                  scrollAreaRef.current.scrollHeight
              }
            }, 10)
          }
        }

        ws.onclose = () => {
          console.log('Borg console WebSocket disconnected')
          setIsConnected(false)
          setConsoleOutput((prev) => {
            const updated = [
              ...prev,
              `[${new Date().toLocaleTimeString()}] Disconnected from borg console`,
            ]
            return updated.length > 1000 ? updated.slice(-1000) : updated
          })

          if (keepaliveRef.current) {
            clearInterval(keepaliveRef.current)
            keepaliveRef.current = null
          }

          // Reconnect after 3 seconds
          setTimeout(connectWebSocket, 3000)
        }

        ws.onerror = (error) => {
          console.error('Borg console WebSocket error:', error)
          setConsoleOutput((prev) => {
            const updated = [
              ...prev,
              `[${new Date().toLocaleTimeString()}] WebSocket error occurred`,
            ]
            return updated.length > 1000 ? updated.slice(-1000) : updated
          })
        }

        wsRef.current = ws
      } catch (error) {
        console.error('Failed to connect to borg console WebSocket:', error)
        setConsoleOutput((prev) => {
          const updated = [
            ...prev,
            `[${new Date().toLocaleTimeString()}] Failed to connect to borg console`,
          ]
          return updated.length > 1000 ? updated.slice(-1000) : updated
        })
      }
    }

    connectWebSocket()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (keepaliveRef.current) {
        clearInterval(keepaliveRef.current)
      }
    }
  }, [server?.uuid, server?.node, user?.token])

  const toggleConsole = () => {
    if (!isConsoleVisible) {
      // Reset to default height when opening
      setConsoleHeight(300)
    }
    setIsConsoleVisible(!isConsoleVisible)
  }

  // Buffer lines for better UX - make them visible
  const bufferLines = Array(1).fill(' ') // Use space instead of empty string
  const displayOutput = [...consoleOutput, ...bufferLines]

  return (
    <>
      {/* Spacer to prevent content from being hidden behind console */}
      <div
        style={{
          height: isConsoleVisible ? `${consoleHeight}px` : '40px',
          transition: isResizing ? 'none' : 'height 0.2s ease',
        }}
      />

      {/* Console section */}
      <div
        className="fixed bottom-0 right-0 bg-background border-t border-border z-30 flex flex-col"
        style={{
          left: consoleLeftOffset,
          height: isConsoleVisible ? `${consoleHeight}px` : '40px',
          transition: isResizing ? 'none' : 'height 0.2s ease, left 0.3s ease',
        }}
      >
        {/* Console header */}
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4" />
            <span className="text-sm font-medium">Borg Console</span>
            <Badge
              variant={isConnected ? 'default' : 'destructive'}
              className="text-xs"
            >
              {isConnected ? 'Connected' : 'Disconnected'}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleConsole}
              className="h-6 w-6 p-0"
            >
              {isConsoleVisible ? (
                <Minimize2 className="h-3 w-3" />
              ) : (
                <Maximize2 className="h-3 w-3" />
              )}
            </Button>
          </div>
        </div>

        {/* Resize handle */}
        {isConsoleVisible && (
          <div
            ref={resizeRef}
            className="absolute top-0 left-0 right-0 h-1 cursor-row-resize bg-border hover:bg-accent transition-colors"
            onMouseDown={startResize}
          />
        )}

        {/* Console content */}
        {isConsoleVisible && (
          <div className="relative flex-1 overflow-hidden">
            <div
              className="absolute inset-0 p-4 overflow-auto font-mono text-sm"
              ref={scrollAreaRef}
              onScroll={handleScroll}
            >
              <div className="space-y-1 min-h-full">
                {consoleOutput.length === 0 ? (
                  <div className="text-muted-foreground">
                    Waiting for borg output...
                  </div>
                ) : (
                  displayOutput.map((line, index) => (
                    <div
                      key={index}
                      className="whitespace-pre-wrap min-h-[1.25rem]"
                    >
                      {line || '\u00A0'}{' '}
                      {/* Non-breaking space for empty lines */}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Floating scroll to bottom button */}
            {!isAtBottom && (
              <div className="absolute bottom-4 right-4 z-10 pointer-events-none">
                <Button
                  onClick={scrollToBottom}
                  size="sm"
                  className="h-8 w-8 p-0 rounded-full shadow-lg bg-primary text-primary-foreground hover:bg-primary/90 pointer-events-auto"
                  variant="default"
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}
