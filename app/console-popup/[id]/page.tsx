'use client'

import { useEffect } from 'react'
import { useParams } from 'next/navigation'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useServerStore } from '@/stores/serverStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { PopupConsole } from '@/app/server/[id]/console/components/PopupConsole'

export default function ConsolePopupPage() {
  const params = useParams()
  const serverId = params?.id as string

  const { fetchServer, server, isConnected } = useServerStore()
  const { connect } = useWebSocketStore()
  const { setupEventHandlers, consoleLines, requestLogs } = useConsoleStore()

  // Fetch server info and establish WebSocket connection
  useEffect(() => {
    if (serverId) {
      fetchServer(serverId).then((serverInfo) => {
        if (serverInfo) {
          connect(serverInfo)
        }
      })
    }
  }, [serverId, fetchServer, connect])

  // Setup event handlers for console
  useEffect(() => {
    const cleanup = setupEventHandlers()
    return cleanup
  }, [setupEventHandlers])

  // Request logs when connected
  useEffect(() => {
    if (isConnected && consoleLines.length === 0) {
      setTimeout(() => {
        requestLogs()
      }, 100)
    }
  }, [isConnected, consoleLines.length, requestLogs])

  // Set document title
  useEffect(() => {
    if (server?.name) {
      document.title = `Console - ${server.name}`
    } else {
      document.title = 'Console'
    }
  }, [server?.name])

  return <PopupConsole />
}
