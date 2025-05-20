'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { BackupRow } from './components/BackupRow'
import { CreateBackupButton } from './components/CreateBackupButton'
import {
  ServerBackupContext,
  useServerBackups,
  useBackupContext,
} from '@/api/server/backups'
import { useServer } from '@/app/server/[id]/ServerProvider'
import { ServerBackup } from '@/api/server/types'
import { default as getServer } from '@/api/server/getServer'
import { Server } from '@/api/server/getServer'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocket } from '@/app/WebSocketContext'

export default function BackupsPage() {
  const { id } = useParams()
  const { server, loading } = useServer()
  const [page, setPage] = useState(1)
  const [serverData, setServerData] = useState<Server | null>(null)
  const { setStatus } = useServerStore()

  // Get server ID from context with fallback to params
  const serverId = server?.uuid || (id as string)
  console.log('BackupsPage server ID sources:', {
    fromContext: server?.uuid,
    fromParams: id,
    using: serverId,
  })

  // Fetch the full server data to get feature limits
  useEffect(() => {
    if (!serverId) return

    const fetchServerData = async () => {
      try {
        const [data] = await getServer(serverId)
        setServerData(data)
      } catch (error) {
        console.error('Failed to fetch server data:', error)
      }
    }

    fetchServerData()
  }, [serverId])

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
    const { addListener, removeListener } = useWebSocket()

    // Get backup limit from server data
    const backupLimit = serverData?.featureLimits?.backups ?? 0

    // Listen for backup completion events
    useEffect(() => {
      if (!serverId) return

      const handleBackupCompleted = (args: any) => {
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
    }, [addListener, removeListener, mutate, serverId])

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

    // Error state
    if (!backups) {
      return (
        <div className="p-4 border rounded-md border-red-500 bg-red-500/10 text-red-500">
          Failed to load backups
        </div>
      )
    }

    return (
      <div className="space-y-4">
        {error && (
          <div className="p-4 border rounded-md border-red-500 bg-red-500/10 text-red-500">
            Failed to load backups
          </div>
        )}

        <div className="space-y-2">
          {backups.items.length === 0 ? (
            backupLimit > 0 ? (
              <p className="text-center text-sm text-neutral-500">
                {page > 1
                  ? "Looks like we've run out of backups to show you, try going back a page."
                  : 'It looks like there are no backups currently stored for this server.'}
              </p>
            ) : null
          ) : (
            backups.items.map((backup, index) => (
              <BackupRow
                key={backup.uuid}
                backup={backup}
                className={index > 0 ? 'mt-2' : undefined}
                onBackupRestored={() => {
                  mutate()

                  // Set server status in store to indicate restore in progress
                  setStatus('restoring_backup' as any)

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

        {backups.pagination && backups.pagination.totalPages > 1 && (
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
                Page {page} of {backups.pagination.totalPages}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(backups.pagination.totalPages, p + 1))
                }
                disabled={page === backups.pagination.totalPages}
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
          {backupLimit > 0 && backups.backupCount > 0 && (
            <p className="text-sm text-muted-foreground mb-4 sm:mr-6 sm:mb-0">
              {backups.backupCount} of {backupLimit} backups have been created
              for this server.
            </p>
          )}
          {backupLimit > 0 && backupLimit > backups.backupCount && (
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

  // If we're still loading the server data, show a loading spinner
  if (loading && !serverData) {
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
