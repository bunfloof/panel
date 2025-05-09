'use client'

import { useEffect } from 'react'
import { use } from 'react'
import SubNavigation from '../../components/SubNavigation'
import WebSocketStatus from '@/components/WebSocketStatus'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'

interface ServerLayoutProps {
  children: React.ReactNode
  params: { id: string } | Promise<{ id: string }>
}

export default function ServerLayout({ children, params }: ServerLayoutProps) {
  // Resolve params properly
  const resolvedParams = use(params)
  const serverId = resolvedParams.id

  const { fetchServer, server, loading, error } = useServerStore()
  const { connect, disconnect } = useWebSocketStore()

  // Initialize - fetch server data
  useEffect(() => {
    const initServer = async () => {
      console.log('[DEBUG] Initializing server:', serverId)
      const serverInfo = await fetchServer(serverId)

      // If we got server info, connect to websocket
      if (serverInfo) {
        console.log('[DEBUG] Server info loaded, connecting to websocket')
        connect(serverInfo)
      }
    }

    initServer()

    // Cleanup on unmount
    return () => {
      console.log('[DEBUG] Cleaning up server layout')
      disconnect()
    }
  }, [serverId, fetchServer, connect, disconnect])

  return (
    <SubNavigation serverId={serverId}>{children}</SubNavigation>
  )
  // return (
  //   <div>
  //     {/* WebSocket Status Banner */}
  //     {/* <WebSocketStatus /> */}
      
  //     {/* Show loading or error states if needed */}
  //     {loading && (
  //       <div className="flex items-center justify-center min-h-96">
  //         <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
  //       </div>
  //     )}

  //     {error && (
  //       <div className="p-6">
  //         <div className="rounded-lg bg-red-50 p-4 border border-red-200">
  //           <p className="text-red-700">{error}</p>
  //         </div>
  //       </div>
  //     )}

  //     {/* Render children when server is loaded */}
  //     {!loading && !error && server && (
  //       <SubNavigation serverId={serverId}>{children}</SubNavigation>
  //     )}
  //   </div>
  // )
}