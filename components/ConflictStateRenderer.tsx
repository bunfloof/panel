import React, { useEffect, useState, useRef } from 'react'
import { ScreenBlock } from '@/components/ui/screen-block'
import { ServerStatus as ApiServerStatus } from '@/api/server/types'
import { ServerCog, AlertTriangle, RefreshCcw, RotateCw } from 'lucide-react'
import {
  useServerStore,
  ServerStatus as StoreServerStatus,
} from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import { useWebSocketStore } from '@/stores/websocketStore'

// Check if we're in development mode
const isDevelopment = process.env.NODE_ENV === 'development'

// No props needed as we'll get everything from the store
export function ConflictStateRenderer() {
  const { server, status, inConflictState, fetchServer } = useServerStore()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const pollingRef = useRef<NodeJS.Timeout | null>(null)

  // Force re-evaluation of inConflictState
  useEffect(() => {
    // This is a dummy effect that ensures we re-evaluate when server or status changes
  }, [server, status])

  // Auto-polling to detect and fix inconsistent states (like completed backup with stale status)
  useEffect(() => {
    // Clear any existing polling
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
    }

    // Only set up polling if we're in restoring_backup status
    if (status === 'restoring_backup') {
      console.log(
        '[DEBUG] Setting up auto-polling for backup restoration state'
      )

      // Use a server-side state flag to track if we've already handled a state change
      let stateChangeHandled = false

      // Poll every 5 seconds to check if backup is actually complete
      pollingRef.current = setInterval(async () => {
        if (!server?.uuid || stateChangeHandled) return

        try {
          console.log('[DEBUG] Auto-polling to check if backup is complete')

          // Fetch fresh server data directly from the API
          const response = await fetch(`/api/client/servers/${server.uuid}`, {
            credentials: 'include',
            cache: 'no-store',
          })

          if (!response.ok) {
            console.error(
              `[DEBUG] Auto-poll API request failed: ${response.status}`
            )
            return
          }

          const data = await response.json()
          console.log('[DEBUG] Auto-poll received server data:', {
            status: status,
            apiInstalling: data.attributes.is_installing,
            currentInstalling: server.isInstalling,
          })

          // Check for inconsistent state: API shows not installing but status still restoring
          if (status === 'restoring_backup' && !data.attributes.is_installing) {
            console.log(
              '[DEBUG] Auto-poll detected completed backup but stale status, clearing state'
            )

            // Mark that we've handled this state change
            stateChangeHandled = true

            // Create updated server object
            const updatedServer = {
              ...server,
              isInstalling: false,
              isTransferring: !!data.attributes.is_transferring,
              isNodeUnderMaintenance:
                !!data.attributes.is_node_under_maintenance,
            }

            // Update both server and status to clear the conflict state
            const serverStore = useServerStore.getState()

            // First update the server object
            serverStore.setServer(updatedServer)

            // Then force the status to offline (not restoring_backup)
            // This will trigger a single API call through the status change handler
            serverStore.setStatus('offline')

            // Re-establish websocket connection
            const { disconnect, connect } = useWebSocketStore.getState()
            disconnect()

            setTimeout(() => {
              console.log(
                '[DEBUG] Reconnecting WebSocket after auto-detected backup completion'
              )
              connect(updatedServer)
            }, 1000)

            // Clear this polling interval since we've fixed the issue
            if (pollingRef.current) {
              clearInterval(pollingRef.current)
              pollingRef.current = null
            }
          }
        } catch (error) {
          console.error('[DEBUG] Error in auto-polling:', error)
        }
      }, 5000) // Check every 5 seconds
    }

    // Cleanup
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [server, status]) // Re-establish polling if server or status changes

  console.log('[DEBUG] ConflictStateRenderer', {
    server,
    status,
    inConflictState,
    isInstalling: server?.isInstalling,
  })

  // If server is null, we're still loading - don't show anything yet
  if (!server) {
    console.log('[DEBUG] Not showing conflict state renderer - server is null')
    return null
  }

  // Check directly for conflict conditions instead of relying on computed state
  const isInConflict =
    status === 'restoring_backup' ||
    server.isInstalling ||
    server.isTransferring ||
    server.isNodeUnderMaintenance

  if (!isInConflict) {
    console.log(
      '[DEBUG] Not showing conflict state renderer - not in conflict',
      {
        status,
        isInstalling: server.isInstalling,
      }
    )
    return null
  }

  // Manual refresh handler
  const handleRefresh = async () => {
    if (isRefreshing) return

    setIsRefreshing(true)

    try {
      // Get server ID from current server
      const serverId = server.uuid
      console.log('[DEBUG] Manually refreshing server status for:', serverId)

      // Fetch fresh server data directly from the API
      const response = await fetch(`/api/client/servers/${serverId}`, {
        credentials: 'include',
        cache: 'no-store',
      })

      if (!response.ok) {
        throw new Error(
          `Server refresh failed: ${response.status} ${response.statusText}`
        )
      }

      const data = await response.json()
      console.log('[DEBUG] Refresh received server data:', data.attributes)

      // Always force an update from the API data
      if (data.attributes) {
        // Create updated server object with API data
        const updatedServer = {
          ...server,
          isInstalling: !!data.attributes.is_installing,
          isTransferring: !!data.attributes.is_transferring,
          isNodeUnderMaintenance: !!data.attributes.is_node_under_maintenance,
        }

        // IMPORTANT: If API shows install is complete (isInstalling=false) but we're still
        // showing restoring_backup status, force an update to both server and status
        if (status === 'restoring_backup' && !data.attributes.is_installing) {
          console.log(
            '[DEBUG] Found discrepancy: API shows installation complete but status is still restoring_backup'
          )

          // Update both server and status to clear the conflict state
          const serverStore = useServerStore.getState()

          // First update the server object
          serverStore.setServer(updatedServer)

          // Then force the status to offline (not restoring_backup)
          // This will trigger a single API call through the status change handler
          serverStore.setStatus('offline')

          // No need for an explicit fetchServer call - the setStatus handler will do it

          // Re-establish websocket connection
          const { disconnect, connect } = useWebSocketStore.getState()
          disconnect()

          setTimeout(() => {
            console.log(
              '[DEBUG] Reconnecting WebSocket after backup completion'
            )
            connect(updatedServer)
          }, 1500)

          console.log(
            '[DEBUG] Forced server status update to clear restore state'
          )
        } else {
          // Normal update using the store method
          await fetchServer(serverId)
        }
      } else {
        // Fallback to normal fetch if no attributes
        await fetchServer(serverId)
      }

      // After successful API call:
      const serverStore = useServerStore.getState()
      if (serverStore.server) {
        const updatedServer = {
          ...serverStore.server,
          isInstalling: true,
        }
        serverStore.setServer(updatedServer)
      }
    } catch (error) {
      console.error('[DEBUG] Error refreshing server status:', error)
      // Fall back to standard refresh
      await fetchServer(server.uuid)
    } finally {
      setIsRefreshing(false)
    }
  }

  // Refresh button element - used across all ScreenBlock instances
  const refreshButton = (
    <Button
      onClick={handleRefresh}
      disabled={isRefreshing}
      className="mt-4 mx-auto cursor-pointer"
    >
      {isRefreshing ? (
        <>
          <RotateCw className="h-4 w-4 mr-2 animate-spin" />
          Refreshing...
        </>
      ) : (
        <>
          <RotateCw className="h-4 w-4 mr-2" />
          Refresh Status
        </>
      )}
    </Button>
  )

  // Convert store status to equivalent UI state
  const isInstalling = server.isInstalling
  const isSuspended = false // We don't have this status in the store directly
  const isRestoringBackup = status === 'restoring_backup'

  console.log('[DEBUG] Showing conflict renderer with state', {
    isInstalling,
    isSuspended,
    isRestoringBackup,
  })

  // Check for restoring backup first (higher priority)
  if (isRestoringBackup || server.isTransferring) {
    return (
      <ScreenBlock
        title={server.isTransferring ? 'Transferring' : 'Restoring from Backup'}
        image={
          <RefreshCcw className="h-16 w-16 text-primary animate-[spin_2s_linear_infinite_reverse]" />
        }
        message={
          server.isTransferring
            ? 'Your server is being transferred to a new node, please check back later.'
            : 'Your server is currently being restored from a backup, please check back in a few minutes.'
        }
      >
        {refreshButton}
      </ScreenBlock>
    )
  }

  if (isInstalling) {
    return (
      <ScreenBlock
        title="Running Installer"
        image={<ServerCog className="h-16 w-16 text-primary" />}
        message="Your server should be ready soon, please try again in a few minutes."
      >
        {refreshButton}
      </ScreenBlock>
    )
  }

  if (isSuspended) {
    return (
      <ScreenBlock
        title="Server Suspended"
        image={<AlertTriangle className="h-16 w-16 text-destructive" />}
        message="This server is suspended and cannot be accessed."
      >
        {refreshButton}
      </ScreenBlock>
    )
  }

  if (server.isNodeUnderMaintenance) {
    return (
      <ScreenBlock
        title="Node under Maintenance"
        image={<AlertTriangle className="h-16 w-16 text-destructive" />}
        message="The node of this server is currently under maintenance."
      >
        {refreshButton}
      </ScreenBlock>
    )
  }

  // Default conflict screen as fallback - should rarely get here
  return (
    <ScreenBlock
      title="Server Unavailable"
      image={<AlertTriangle className="h-16 w-16 text-destructive" />}
      message="Your server is currently unavailable. Please try again later."
    >
      {refreshButton}
    </ScreenBlock>
  )
}
