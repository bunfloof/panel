'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Terminal,
  ChevronUp,
  ChevronDown,
  Minimize2,
  Maximize2,
} from 'lucide-react'

interface BorgBackupsLayoutProps {
  children: React.ReactNode
}

export default function BorgBackupsLayout({
  children,
}: BorgBackupsLayoutProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()

  // Console state
  const [consoleHeight, setConsoleHeight] = useState(300)
  const [isConsoleVisible, setIsConsoleVisible] = useState(true)
  const [consoleOutput, setConsoleOutput] = useState<string[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [isResizing, setIsResizing] = useState(false)

  // Refs
  const resizeRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const keepaliveRef = useRef<NodeJS.Timeout | null>(null)
  const consoleScrollRef = useRef<HTMLDivElement>(null)

  // Resizer drag handling
  const startResize = (e: React.MouseEvent) => {
    setIsResizing(true)
    e.preventDefault()

    const startY = e.clientY
    const startHeight = consoleHeight

    const handleMouseMove = (e: MouseEvent) => {
      const newHeight = Math.max(
        150,
        Math.min(600, startHeight - (e.clientY - startY))
      )
      setConsoleHeight(newHeight)
    }

    const handleMouseUp = () => {
      setIsResizing(false)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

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
          setConsoleOutput((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] Connected to borg console`,
          ])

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
          setConsoleOutput((prev) => [...prev, message])

          // Auto-scroll to bottom
          setTimeout(() => {
            if (consoleScrollRef.current) {
              consoleScrollRef.current.scrollTop =
                consoleScrollRef.current.scrollHeight
            }
          }, 10)
        }

        ws.onclose = () => {
          console.log('Borg console WebSocket disconnected')
          setIsConnected(false)
          setConsoleOutput((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] Disconnected from borg console`,
          ])

          if (keepaliveRef.current) {
            clearInterval(keepaliveRef.current)
            keepaliveRef.current = null
          }

          // Reconnect after 3 seconds
          setTimeout(connectWebSocket, 3000)
        }

        ws.onerror = (error) => {
          console.error('Borg console WebSocket error:', error)
          setConsoleOutput((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] WebSocket error occurred`,
          ])
        }

        wsRef.current = ws
      } catch (error) {
        console.error('Failed to connect to borg console WebSocket:', error)
        setConsoleOutput((prev) => [
          ...prev,
          `[${new Date().toLocaleTimeString()}] Failed to connect to borg console`,
        ])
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
    setIsConsoleVisible(!isConsoleVisible)
  }

  const clearConsole = () => {
    setConsoleOutput([])
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Main content area */}
      <div
        className="flex-1 overflow-auto"
        style={{
          marginBottom: isConsoleVisible ? `${consoleHeight}px` : '0px',
          transition: isResizing ? 'none' : 'margin-bottom 0.2s ease',
        }}
      >
        <div className="p-6">{children}</div>
      </div>

      {/* Console section */}
      <div
        className="fixed bottom-0 left-0 right-0 bg-background border-t border-border"
        style={{
          height: isConsoleVisible ? `${consoleHeight}px` : '32px',
          transition: isResizing ? 'none' : 'height 0.2s ease',
        }}
      >
        {/* Console header */}
        <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border">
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
              onClick={clearConsole}
              className="h-6 px-2 text-xs"
            >
              Clear
            </Button>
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
          <ScrollArea className="h-full p-4" ref={consoleScrollRef}>
            <div className="font-mono text-sm space-y-1">
              {consoleOutput.length === 0 ? (
                <div className="text-muted-foreground">
                  Waiting for borg output...
                </div>
              ) : (
                consoleOutput.map((line, index) => (
                  <div key={index} className="whitespace-pre-wrap">
                    {line}
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  )
}
