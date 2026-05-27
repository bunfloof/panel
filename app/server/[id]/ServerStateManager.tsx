'use client'

import { useEffect, useRef } from 'react'
import { useParams, usePathname } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import { SocketEvent, useWebSocketStore } from '@/stores/websocketStore'
import { useConsoleStore } from '@/stores/consoleStore'
import { useExtendedServerStore } from '@/stores/extendedServerStore'
import { useMinecraftPingStore } from '@/stores/minecraftPingStore'
import getServer from '@/api/server/getServer'

/**
 * ServerStateManager handles all the server state management logic:
 * - Server initialization
 * - WebSocket connection management
 * - Status polling
 * - Conflict state transitions
 *
 * It doesn't render anything visible - it just manages state.
 */
export function useServerStateManager() {
  // Get params and current path
  const params = useParams()
  const pathname = usePathname()
  const serverId = params?.id as string

  // Check if current tab is console
  const isConsoleTab = pathname?.endsWith('/console')

  // Get store hooks with individual selectors to prevent unnecessary re-renders
  // Destructuring the entire store would cause re-renders on any state change
  const fetchServer = useServerStore((state) => state.fetchServer)
  const server = useServerStore((state) => state.server)
  const loading = useServerStore((state) => state.loading)
  const error = useServerStore((state) => state.error)
  const inConflictState = useServerStore((state) => state.inConflictState)
  const status = useServerStore((state) => state.status)
  const setPermissions = useServerStore((state) => state.setPermissions)

  const connect = useWebSocketStore((state) => state.connect)
  const disconnect = useWebSocketStore((state) => state.disconnect)

  // References for timers and state tracking
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const previousConflictStateRef = useRef(inConflictState)

  // Set up console event handlers globally (not just when console component mounts)
  // This ensures we receive logs even when navigating between pages
  useEffect(() => {
    const { setupEventHandlers } = useConsoleStore.getState()
    console.log('[DEBUG] Setting up global console event handlers')
    const cleanup = setupEventHandlers()

    return () => {
      console.log('[DEBUG] Cleaning up global console event handlers')
      cleanup()
    }
  }, []) // Empty dependency array - only set up once per server session

  // Initialize server data and establish WebSocket connection
  useEffect(() => {
    const initServer = async () => {
      console.log('[DEBUG] Initializing server:', serverId)
      const serverInfo = await fetchServer(serverId)

      // Also fetch permissions using the API
      try {
        // Get server info with permissions
        const [, permissions] = await getServer(serverId)
        console.log('[DEBUG] Setting permissions:', permissions)

        // Set the permissions in the store
        setPermissions(permissions)
      } catch (error) {
        console.error('[ERROR] Failed to fetch permissions:', error)
      }

      // If we got server info, connect to websocket
      if (serverInfo) {
        console.log('[DEBUG] Server info loaded, connecting to websocket')
        connect(serverInfo)
      }
    }

    initServer()

    // Cleanup on unmount
    return () => {
      console.log('[DEBUG] Cleaning up server state manager')
      disconnect()
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
    }
  }, [serverId, fetchServer, connect, disconnect, setPermissions])

  // Set up polling to check server status
  useEffect(() => {
    // Similar to the init, we should fetch permissions in polling too
    const handlePolling = async () => {
      // Get the current states each time
      const currentConnected = useServerStore.getState().isConnected
      const currentConflictState = useServerStore.getState().inConflictState
      const currentIsConsole = pathname?.endsWith('/console')
      const currentShouldSkipPolling = currentIsConsole && currentConnected

      // Stop polling if no longer in conflict or should skip (console + connected)
      if (!currentConflictState || currentShouldSkipPolling) {
        console.log(
          '[DEBUG] Stopping polling - ' +
            (!currentConflictState
              ? 'no longer in conflict state'
              : 'console page with active connection')
        )
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
        return
      }

      console.log(
        '[DEBUG] Polling server status' +
          (currentIsConsole ? ' (console page)' : ' (non-console page)')
      )
      await fetchServer(serverId)

      // Also refresh permissions
      try {
        const [, permissions] = await getServer(serverId)
        useServerStore.getState().setPermissions(permissions)
      } catch (error) {
        console.error(
          '[ERROR] Failed to fetch permissions during polling:',
          error
        )
      }
    }

    // Clear any existing interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
    }

    // Check current connection and page state
    const { isConnected } = useServerStore.getState()
    const isConsole = isConsoleTab // Whether we're on the console page

    // Only skip polling if:
    // 1. We're in console tab AND
    // 2. WebSocket is connected
    const shouldSkipPolling = isConsole && isConnected

    // Set up polling if in conflict state and not skipping
    if (inConflictState && !shouldSkipPolling) {
      console.log(
        '[DEBUG] Starting polling for server status changes' +
          (isConsole ? ' (console page)' : ' (non-console page)')
      )

      pollingIntervalRef.current = setInterval(handlePolling, 10000) // Poll every 10 seconds
    } else if (shouldSkipPolling) {
      console.log(
        '[DEBUG] Not polling - console page with active WebSocket connection'
      )
    }

    // Clean up on unmount or when conflict state changes
    return () => {
      if (pollingIntervalRef.current) {
        console.log('[DEBUG] Stopping polling for server status changes')
        clearInterval(pollingIntervalRef.current)
      }
    }
  }, [
    inConflictState,
    fetchServer,
    serverId,
    isConsoleTab,
    pathname,
    setPermissions,
  ])

  // Detect transitions from conflict to non-conflict state and ensure websocket is connected.
  // We intentionally do NOT call disconnect() here: tearing down the socket would clear the
  // console store (see websocketStore.connect's "new server" reset path) and discard the
  // install/restore output that an admin was already watching. The websocketStore's connect()
  // is idempotent for the same server, so calling it on an already-open socket is a no-op.
  useEffect(() => {
    const wasInConflict = previousConflictStateRef.current
    const isNowInConflict = inConflictState

    previousConflictStateRef.current = isNowInConflict

    if (wasInConflict && !isNowInConflict) {
      console.log(
        '[DEBUG] Server exited conflict state, ensuring websocket is connected'
      )

      const ensureWebsocketConnected = async () => {
        try {
          const serverInfo = await fetchServer(serverId)
          if (!serverInfo) return

          const alreadyConnected = useServerStore.getState().isConnected
          if (alreadyConnected) {
            console.log(
              '[DEBUG] Websocket already connected, skipping reconnect to preserve console state'
            )
            return
          }

          connect(serverInfo)
        } catch (error) {
          console.error(
            '[DEBUG] Error ensuring websocket connection after conflict resolution:',
            error
          )
        }
      }

      ensureWebsocketConnected()
    }
  }, [inConflictState, serverId, fetchServer, connect])

  // Listen for daemon-emitted install lifecycle events so the screenblock + badge can
  // automatically clear themselves when the install finishes (and so they show up
  // immediately when it starts, e.g. on reinstall).
  useEffect(() => {
    const { addListener, removeListener } = useWebSocketStore.getState()

    const handleInstallCompleted = () => {
      console.log('[DEBUG] install completed event received, refreshing server data')
      fetchServer(serverId).catch((error) =>
        console.error('[DEBUG] Failed to refresh server after install completed:', error)
      )
    }

    const handleInstallStarted = () => {
      console.log('[DEBUG] install started event received, marking server as installing')
      const { server: currentServer } = useServerStore.getState()
      if (currentServer) {
        useServerStore.getState().setServer({
          ...currentServer,
          isInstalling: true,
        })
      }
    }

    addListener(SocketEvent.INSTALL_COMPLETED, handleInstallCompleted)
    addListener(SocketEvent.INSTALL_STARTED, handleInstallStarted)

    return () => {
      removeListener(SocketEvent.INSTALL_COMPLETED, handleInstallCompleted)
      removeListener(SocketEvent.INSTALL_STARTED, handleInstallStarted)
    }
  }, [serverId, fetchServer])

  // Minecraft ping connection management
  // This runs here (not in the sidebar) so pinging works regardless of sidebar visibility
  const { isMinecraftNest } = useExtendedServerStore()
  const isMinecraft = isMinecraftNest()
  const {
    pingMethod,
    connect: connectPing,
    disconnect: disconnectPing,
    parseMulticraftOutput,
    startMulticraftPing,
    stopMulticraftPing,
  } = useMinecraftPingStore()
  const { sendCommand, addListener, removeListener } = useWebSocketStore()

  useEffect(() => {
    if (!isMinecraft || !server?.allocations?.length) {
      return
    }

    if (pingMethod !== 'websocket') {
      return
    }

    const defaultAllocation = server.allocations.find((a: { is_default: boolean }) => a.is_default)
    const allocation = defaultAllocation || server.allocations[0]

    connectPing(allocation.ip, allocation.port)

    return () => {
      disconnectPing()
    }
  }, [
    isMinecraft,
    server?.allocations,
    server?.uuid,
    pingMethod,
    connectPing,
    disconnectPing,
  ])

  useEffect(() => {
    if (!isMinecraft || pingMethod !== 'multicraft') {
      return
    }

    const handleConsoleOutput = (data: unknown) => {
      if (Array.isArray(data) && data.length > 0) {
        const output = typeof data[0] === 'string' ? data[0] : String(data[0])
        if (output.includes('players online')) {
          parseMulticraftOutput(output)
        }
      }
    }

    addListener('console output', handleConsoleOutput)

    const isServerOnline = () => status === 'running'
    startMulticraftPing(sendCommand, isServerOnline)

    return () => {
      removeListener('console output', handleConsoleOutput)
      stopMulticraftPing()
    }
  }, [
    isMinecraft,
    pingMethod,
    status,
    addListener,
    removeListener,
    sendCommand,
    parseMulticraftOutput,
    startMulticraftPing,
    stopMulticraftPing,
  ])

  // Log server state for debugging
  useEffect(() => {
    console.log('[DEBUG] Server state:', {
      inConflictState,
      server: server
        ? {
            isInstalling: server.isInstalling,
            isTransferring: server.isTransferring,
            isNodeUnderMaintenance: server.isNodeUnderMaintenance,
            uuid: server.uuid,
          }
        : 'null',
      status,
      isConsoleTab,
      loading,
      storeState: {
        directConflictState: useServerStore.getState().inConflictState,
      },
    })
  }, [inConflictState, server, status, isConsoleTab, loading])

  // Return all the state and data needed by the layout
  return {
    server,
    status,
    loading,
    error,
    inConflictState,
    isConsoleTab,
  }
}
