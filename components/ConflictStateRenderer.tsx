import React, { useState } from 'react'
import { ScreenBlock } from '@/components/ui/screen-block'
import { ServerCog, AlertTriangle, RefreshCcw, RotateCw } from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'

/**
 * ConflictStateRenderer displays a blocking screen when the server is in a
 * conflict state (restoring backup, installing, transferring, etc.)
 */
export function ConflictStateRenderer() {
  const { server, status, inConflictState, fetchServer } = useServerStore()
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Refresh handler - re-fetches server data to check if conflict is resolved
  const handleRefresh = async () => {
    if (isRefreshing) return
    
    // Get server ID from server object or URL
    let serverId = server?.uuid
    if (!serverId) {
      const pathParts = window.location.pathname.split('/')
      const serverIndex = pathParts.indexOf('server')
      if (serverIndex !== -1 && serverIndex + 1 < pathParts.length) {
        serverId = pathParts[serverIndex + 1]
      }
    }
    
    if (!serverId) return

    setIsRefreshing(true)
    try {
      await fetchServer(serverId)
    } finally {
      setIsRefreshing(false)
    }
  }

  // Check for conflict conditions
  const isInConflict =
    inConflictState ||
    status === 'restoring_backup' ||
    (server && (server.isInstalling || server.isTransferring || server.isNodeUnderMaintenance))

  if (!isInConflict) {
    return null
  }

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

  const isRestoringBackup = status === 'restoring_backup' || server?.isInstalling
  const isTransferring = server?.isTransferring ?? false
  const isNodeUnderMaintenance = server?.isNodeUnderMaintenance ?? false

  // Restoring backup or transferring
  if (isRestoringBackup || isTransferring) {
    return (
      <ScreenBlock
        title={isTransferring ? 'Transferring' : 'Restoring from Backup'}
        image={
          <RefreshCcw className="h-16 w-16 text-primary animate-[spin_2s_linear_infinite_reverse]" />
        }
        message={
          isTransferring
            ? 'Your server is being transferred to a new node, please check back later.'
            : 'Your server is currently being restored from a backup, please check back in a few minutes.'
        }
      >
        {refreshButton}
      </ScreenBlock>
    )
  }

  // Node under maintenance
  if (isNodeUnderMaintenance) {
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

  // Default fallback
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
