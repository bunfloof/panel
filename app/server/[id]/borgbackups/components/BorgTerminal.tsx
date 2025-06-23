'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { useBorgTerminalStore } from '@/stores/borgTerminalStore'
import { borgWebSocketManager } from '@/lib/borgWebSocketManager'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Terminal,
  Minimize2,
  Maximize2,
  ArrowDown,
  Loader2,
} from 'lucide-react'
import useSWR, { mutate } from 'swr'
import { getStatus } from '@/api/borg'

// SWR fetcher function for status
const borgStatusFetcher = async (key: string) => {
  const [, token, serverUuid] = key.split('::') // Skip the "status" prefix
  const response = await getStatus(serverUuid, token)
  if (response.success) {
    return response
  }
  throw new Error(response.error || 'Failed to fetch borg status')
}

export default function BorgTerminal() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const { isOpen: sidebarOpen, isClient } = useSidebarStore()

  // Use persistent terminal store
  const {
    consoleHeight,
    isConsoleVisible,
    consoleOutput,
    connectionState,
    isAtBottom,
    shouldAutoScroll,
    setConsoleHeight,
    setIsConsoleVisible,
    setIsAtBottom,
    setShouldAutoScroll,
  } = useBorgTerminalStore()

  // Local UI state only (non-persistent)
  const [isResizing, setIsResizing] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // Refs for DOM manipulation
  const resizeRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Status fetching with SWR
  const token = user?.token
  const statusCacheKey =
    token && server?.uuid ? `status::${token}::${server.uuid}` : null

  const { data: statusResponse, mutate: refreshStatus } = useSWR(
    statusCacheKey,
    borgStatusFetcher,
    {
      refreshInterval: 0, // No automatic refresh - rely on websocket
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      errorRetryCount: 3,
      errorRetryInterval: 5000,
      dedupingInterval: 1000, // Reduced to allow more frequent updates
      keepPreviousData: false, // Don't keep previous data to see updates immediately
      onError: (err) => {
        console.error('Failed to fetch borg status:', err)
      },
      onSuccess: (data) => {
        console.log('[BORG TERMINAL] Status updated, operations running:', {
          backup: data?.data?.is_backup_running,
          restore: data?.data?.is_restore_running,
        })
      },
    }
  )

  const statusData = statusResponse?.data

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
    const startHeight = isConsoleVisible ? consoleHeight : 0
    const wasInitiallyClosed = !isConsoleVisible

    const handleMouseMove = (e: MouseEvent) => {
      const deltaY = e.clientY - startY
      const newHeight = startHeight - deltaY

      if (wasInitiallyClosed) {
        // If starting from closed state, only open if dragging up significantly
        if (deltaY < -50) {
          // Dragged up at least 50px
          setIsConsoleVisible(true)
          const openHeight = Math.max(
            150,
            Math.min(600, Math.abs(deltaY) + 100)
          )
          setConsoleHeight(openHeight)
        }
      } else {
        // If starting from open state, handle normal resize and close behavior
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
  }, [checkIfAtBottom, setIsAtBottom, setShouldAutoScroll])

  // Scroll to bottom function
  const scrollToBottom = useCallback(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
      setShouldAutoScroll(true)
      setIsAtBottom(true)
    }
  }, [setShouldAutoScroll, setIsAtBottom])

  // Auto-scroll to bottom when console output changes or component mounts
  useEffect(() => {
    if (shouldAutoScroll && isConsoleVisible) {
      scrollToBottom()
    }
  }, [consoleOutput, shouldAutoScroll, isConsoleVisible, scrollToBottom])

  // Auto-scroll to bottom when console is first opened
  useEffect(() => {
    if (isConsoleVisible) {
      // Small delay to ensure DOM is ready
      setTimeout(() => {
        scrollToBottom()
      }, 100)
    }
  }, [isConsoleVisible, scrollToBottom])

  // WebSocket connection using the manager
  useEffect(() => {
    if (
      !server?.uuid ||
      !server?.node ||
      !user?.token ||
      !server?.sftpDetails?.ip
    )
      return

    // Connect using the WebSocket manager
    borgWebSocketManager.connect(server.uuid, server.sftpDetails.ip, user.token)

    // No cleanup needed - WebSocket manager handles persistence
    return () => {
      // Don't disconnect on component unmount since we want persistence
    }
  }, [server?.uuid, server?.node, server?.sftpDetails?.ip, user?.token])

  // Register websocket callback for status updates when operations complete
  useEffect(() => {
    const handleStatusUpdate = () => {
      console.log('[BORG TERMINAL] Operation completed, refreshing status')
      // Multiple refresh attempts with delays
      refreshStatus()
      mutate(statusCacheKey)

      // First delayed attempt
      setTimeout(() => {
        console.log('[BORG TERMINAL] First delayed status refresh')
        refreshStatus()
        mutate(statusCacheKey)
      }, 2000)

      // Second delayed attempt
      setTimeout(() => {
        console.log('[BORG TERMINAL] Second delayed status refresh')
        refreshStatus()
        mutate(statusCacheKey)
      }, 5000)
    }

    console.log('[BORG TERMINAL] Setting up status update callback')
    borgWebSocketManager.addBackupOperationCallback(handleStatusUpdate)

    return () => {
      console.log('[BORG TERMINAL] Cleaning up status update callback')
      borgWebSocketManager.removeBackupOperationCallback(handleStatusUpdate)
    }
  }, [refreshStatus, statusCacheKey])

  const toggleConsole = () => {
    if (!isConsoleVisible) {
      // Reset to default height when opening
      setConsoleHeight(300)
    }
    setIsConsoleVisible(!isConsoleVisible)
  }

  // Get connection dot color based on connection state
  const getConnectionDotColor = () => {
    switch (connectionState) {
      case 'connecting':
        return 'bg-yellow-500'
      case 'connected':
        return 'bg-green-500'
      case 'disconnected':
      default:
        return 'bg-red-500'
    }
  }

  // Get operation badge info
  const getOperationBadge = () => {
    if (statusData?.is_backup_running) {
      return {
        text: 'Backing up',
        showSpinner: true,
      }
    }
    if (statusData?.is_restore_running) {
      return {
        text: 'Restoring',
        showSpinner: true,
      }
    }
    return null
  }

  const operationBadge = getOperationBadge()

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
        <div className="flex items-center justify-between px-4 pt-2 pb-1 bg-card border-b border-border flex-shrink-0">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4" />
            <span className="text-sm font-medium">Borg Console</span>
            {/* Connection status dot */}
            <div
              className={`w-2 h-2 rounded-full ${getConnectionDotColor()}`}
              title={
                connectionState === 'connecting'
                  ? 'Connecting...'
                  : connectionState === 'connected'
                  ? 'Connected'
                  : 'Disconnected'
              }
            />
            {/* Operation badge */}
            {operationBadge && (
              <Badge
                variant="secondary"
                className="text-xs flex items-center gap-1"
              >
                {operationBadge.showSpinner && (
                  <Loader2 className="h-3 w-3 animate-spin" />
                )}
                {operationBadge.text}
              </Badge>
            )}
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

        {/* Resize handle - always visible */}
        <div
          ref={resizeRef}
          className="absolute top-0 left-0 right-0 h-1 cursor-row-resize bg-border hover:bg-accent transition-colors"
          onMouseDown={startResize}
        />

        {/* Console content */}
        {isConsoleVisible && (
          <div className="relative flex-1 overflow-hidden bg-black">
            <div
              className="absolute inset-0 p-4 overflow-auto font-mono text-sm bg-black"
              style={{ color: '#22D045' }}
              ref={scrollAreaRef}
              onScroll={handleScroll}
              data-borg-console-scroll
            >
              <div className="space-y-1 min-h-full">
                {consoleOutput.length === 0 ? (
                  <div style={{ color: '#22D045' }}>
                    {connectionState === 'connecting' ? (
                      'Connecting to borg console...'
                    ) : connectionState === 'connected' ? (
                      <pre
                        style={{ margin: 0, fontFamily: 'monospace' }}
                      >{`   ___                ___           __                   
  / _ )_Pterodactyl_ / _ )___ _____/ /____ _____  ___    
 / _  / _ \\/ __/ _ \`/ _  / _ \`/ __/  '_/ // / _ \\(_-<    
/____/\\___/_/  \\_, /____/\\_,_/\\__/_/\\_\\\\_,_/ .__/___/    
              /___/                       /_/   0.0.1   

Copyright © ${new Date().getFullYear()} Dane Everitt & Contributors

Waiting for borg output...`}</pre>
                    ) : (
                      'Disconnected from borg console. Attempting to reconnect...'
                    )}
                  </div>
                ) : (
                  displayOutput.map((line, index) => {
                    // Check if line starts with [Bun The Furry] for special styling
                    const isBunTheFurryMessage =
                      line.startsWith('[Bun The Furry]')
                    const lineColor = isBunTheFurryMessage
                      ? '#00F7F7'
                      : '#22D045'

                    return (
                      <div
                        key={index}
                        className="whitespace-pre-wrap min-h-[1.25rem]"
                        style={{ color: lineColor }}
                      >
                        {line || '\u00A0'}{' '}
                        {/* Non-breaking space for empty lines */}
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Floating scroll to bottom button */}
            {!isAtBottom && (
              <div className="absolute bottom-4 right-4 z-10 pointer-events-none">
                <Button
                  onClick={scrollToBottom}
                  size="sm"
                  className="h-8 w-8 p-0 shadow-lg pointer-events-auto bg-black/60 border border-[#22D045] hover:bg-black/80"
                  variant="outline"
                  style={{
                    color: '#22D045',
                    borderRadius: '4px',
                  }}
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
