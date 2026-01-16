'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertTriangle } from 'lucide-react'
import { BackupRow } from './components/BackupRow'
import { CreateBackupButton } from './components/CreateBackupButton'
import { ServerBackupContext, useServerBackups } from '@/api/server/backups'
import { ServerBackup } from '@/api/server/types'
import { default as getServer } from '@/api/server/getServer'
import { Server } from '@/api/server/getServer'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'

export default function BackupsPage() {
  const params = useParams()
  const { server, setStatus, inConflictState, status } = useServerStore()
  const [page, setPage] = useState(1)
  const [serverData, setServerData] = useState<Server | null>(null)

  // Get server ID from context with fallback to params
  const serverId = server?.uuid || (params?.id as string)

  // Check if we're in a conflict state - don't make API calls if so
  const isInConflict = inConflictState || status === 'restoring_backup'

  // Fetch the full server data to get feature limits
  useEffect(() => {
    // Don't fetch if in conflict state - the main server fetch will handle showing the conflict screen
    if (!serverId || isInConflict) return

    const fetchServerData = async () => {
      try {
        const [data] = await getServer(serverId)
        setServerData(data)
      } catch (error) {
        console.error('Failed to fetch server data:', error)
      }
    }

    fetchServerData()
  }, [serverId, isInConflict])

  // Create backup context provider values
  const contextValue = { page, setPage }

  // Use the SWR hook inside a wrapper with proper context
  const Backups = () => {
    const {
      data: backups,
      error,
      isLoading,
      mutate,
    } = useServerBackups(serverId || '')
    const { addListener, removeListener } = useWebSocketStore()

    // Get backup limit from server data
    const backupLimit = serverData?.featureLimits?.backups ?? 0

    // Listen for backup completion events
    useEffect(() => {
      if (!serverId) return

      const handleBackupCompleted = (args: string[]) => {
        try {
          // Parse the data from the websocket event
          const backupData = JSON.parse(args[0])
          console.log('Backup completed event received:', backupData)

          // Refresh the entire backup list to get the latest data
          mutate()
        } catch (error) {
          console.error('Error handling backup completed event:', error)
        }
      }

      // Add websocket event listener
      addListener('backup completed', handleBackupCompleted)

      // Clean up listener on unmount
      return () => {
        removeListener('backup completed', handleBackupCompleted)
      }
    }, [addListener, removeListener, mutate])

    const handleBackupCreated = (backup: ServerBackup) => {
      console.log('New backup created:', backup)

      // Add the new backup to the list
      mutate((prev) => {
        if (!prev) return undefined

        console.log('Adding new backup to list', backup)

        // Append the new backup to the bottom of the list
        return {
          ...prev,
          items: [
            ...prev.items,
            {
              ...backup,
              // Make sure completedAt is null since it's a new backup
              completedAt: null,
            },
          ],
          backupCount: prev.backupCount + 1,
        }
      }, false)
    }

    // Loading state
    if (isLoading || !serverId) {
      return (
        <div className="flex items-center justify-center w-full h-64">
          <Spinner />
        </div>
      )
    }

    return (
      <div className="container mx-auto p-4">
        <h1 className="text-3xl font-bold mb-4">Backups</h1>

        {/* Deprecation Alert */}
        <Alert className="mb-6 border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            These are local backups. Don't be like SpringRacks who lost all their data because their backups were stored on the same server. Use Bero backups instead for off-site backups.
          </AlertDescription>
        </Alert>

        {error && (
          <div className="p-4 border rounded-md border-red-500 bg-red-500/10 text-red-500">
            Failed to load backups
          </div>
        )}

        <div className="space-y-2">
          {backups?.items.length === 0 ? (
            backupLimit > 0 ? (
              <p className="text-center text-sm text-muted-foreground">
                {page > 1
                  ? "Looks like we've run out of backups to show you, try going back a page."
                  : 'It looks like there are no backups currently stored for this server.'}
              </p>
            ) : null
          ) : (
            backups?.items.map((backup, index) => (
              <BackupRow
                key={backup.uuid}
                backup={backup}
                className={index > 0 ? 'mt-2' : undefined}
                onBackupRestored={() => {
                  mutate()

                  // Set server status in store to indicate restore in progress
                  setStatus('restoring_backup')

                  // Refetch server data to update the status after restore
                  setTimeout(() => {
                    getServer(serverId)
                      .then(([data]) => setServerData(data))
                      .catch((err) =>
                        console.error('Failed to update server status', err)
                      )
                  }, 1000)
                }}
                onBackupDeleted={(deletedBackupUuid) => {
                  // Update the local cache to filter out the deleted backup
                  mutate((prev) => {
                    if (!prev) return undefined

                    return {
                      ...prev,
                      items: prev.items.filter(
                        (item) => item.uuid !== deletedBackupUuid
                      ),
                      backupCount: prev.backupCount - 1,
                    }
                  }, false)
                }}
              />
            ))
          )}
        </div>

        {backups?.pagination && backups?.pagination.totalPages > 1 && (
          <div className="flex justify-center mt-4">
            <nav className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>

              <div className="flex items-center px-4">
                Page {page} of {backups?.pagination.totalPages}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) =>
                    Math.min(backups?.pagination.totalPages, p + 1)
                  )
                }
                disabled={page === backups?.pagination.totalPages}
              >
                Next
              </Button>
            </nav>
          </div>
        )}

        {backupLimit === 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Backups cannot be created for this server because the backup limit
            is set to 0.
          </p>
        )}

        <div className="mt-6 sm:flex items-center justify-end">
          {backupLimit > 0 && (backups?.backupCount ?? 0) > 0 && (
            <p className="text-sm text-muted-foreground mb-4 sm:mr-6 sm:mb-0">
              {backups?.backupCount} of {backupLimit} backups have been created
              for this server.
            </p>
          )}
          {backupLimit > 0 && backupLimit > (backups?.backupCount ?? 0) && (
            <CreateBackupButton
              serverId={serverId}
              className="w-full sm:w-auto"
              onBackupCreated={handleBackupCreated}
            />
          )}
        </div>
      </div>
    )
  }

  // If we're in conflict state, don't render anything - let the layout handle it
  if (isInConflict) {
    return null
  }

  // If we're still loading the server data, show a loading spinner
  if (!server && !serverData) {
    return (
      <div className="flex items-center justify-center w-full h-64">
        <Spinner />
      </div>
    )
  }

  return (
    <ServerBackupContext.Provider value={contextValue}>
      <div className="space-y-6">
        <Backups />
      </div>
    </ServerBackupContext.Provider>
  )
}
