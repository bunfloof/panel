'use client'

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import { format, formatDistanceToNow } from 'date-fns'
import { LockIcon, ArchiveIcon, MoreHorizontalIcon } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { ServerBackup } from '@/api/server/types'
import { BackupContextMenu } from './BackupContextMenu'
import { getServerBackup } from '@/api/server/backups'
import { toast } from 'sonner'
import { useWebSocket } from '@/app/WebSocketContext'
import { useServer } from '@/app/server/[id]/ServerProvider'

// Helper function to extract error message from API response
const extractErrorMessage = (error: any): string => {
  // Check if it's an Axios error with a response
  if (error.response?.data?.errors && error.response.data.errors.length > 0) {
    return error.response.data.errors[0].detail || 'Unknown error occurred'
  }

  // Fallback to error message or generic message
  return error.message || 'Failed to complete operation'
}

// Simple bytes to human-readable string converter
function bytesToString(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`
}

interface BackupRowProps {
  backup: ServerBackup
  className?: string
  onBackupRestored?: () => void
  onBackupDeleted?: (backupUuid: string) => void
}

export function BackupRow({
  backup,
  className,
  onBackupRestored,
  onBackupDeleted,
}: BackupRowProps) {
  const { id } = useParams()
  const { server } = useServer()
  const serverId = server?.uuid || (id as string)
  console.log('BackupRow server ID sources:', {
    fromContext: server?.uuid,
    fromParams: id,
    using: serverId,
  })

  const [currentBackup, setCurrentBackup] = useState<ServerBackup>(backup)
  const [isDeleted, setIsDeleted] = useState(false)
  const { addListener, removeListener } = useWebSocket()

  // Force a refetch after component mounts for backups in progress
  useEffect(() => {
    if (!serverId) return

    const checkInitialStatus = async () => {
      // Only check for backups that don't have a completed status yet
      if (currentBackup.completedAt === null) {
        try {
          const updatedBackup = await getServerBackup(
            serverId,
            currentBackup.uuid
          )

          // Update if received data shows completion or different status
          if (
            updatedBackup.completedAt !== null ||
            updatedBackup !== currentBackup
          ) {
            setCurrentBackup(updatedBackup)
          }
        } catch (error) {
          console.error('Error during initial backup status check:', error)
        }
      }
    }

    // Run the initial check
    checkInitialStatus()
  }, [currentBackup.uuid, currentBackup.completedAt, serverId])

  // Listen for backup completion events via websocket
  useEffect(() => {
    if (currentBackup.completedAt !== null) {
      // Already completed, no need to listen
      return
    }

    const handleBackupCompleted = (args: any) => {
      try {
        // Parse the JSON string from the args
        const backupData = JSON.parse(args[0])

        // Check if this event is for our backup
        if (backupData.uuid === currentBackup.uuid) {
          // Update the backup with completed data
          const updatedBackup: ServerBackup = {
            ...currentBackup,
            completedAt: new Date(),
            isSuccessful: backupData.is_successful,
            bytes: backupData.file_size,
            checksum: backupData.checksum,
          }

          setCurrentBackup(updatedBackup)
        }
      } catch (error) {
        console.error('Error handling backup completed event:', error)
      }
    }

    // Add websocket event listener
    addListener('backup completed', handleBackupCompleted)

    // Cleanup listener on unmount or when backup completes
    return () => {
      removeListener('backup completed', handleBackupCompleted)
    }
  }, [currentBackup, addListener, removeListener])

  // If the backup is deleted, don't render anything
  if (isDeleted) {
    return null
  }

  return (
    <div
      className={`border rounded-md p-4 flex flex-wrap md:flex-nowrap items-center ${
        className || ''
      }`}
    >
      <div className="flex items-center w-full md:flex-1">
        <div className="mr-4 flex-shrink-0">
          {currentBackup.completedAt !== null ? (
            currentBackup.isLocked ? (
              <LockIcon className="text-yellow-500 h-4 w-4" />
            ) : (
              <ArchiveIcon className="h-4 w-4" />
            )
          ) : (
            <Spinner size="sm" />
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1 w-0">
          <div className="flex items-center text-sm mb-1">
            {currentBackup.completedAt !== null &&
              !currentBackup.isSuccessful && (
                <span className="bg-red-500 py-px px-2 rounded-full text-white text-xs uppercase border border-red-600 mr-2 flex-shrink-0">
                  Failed
                </span>
              )}
            <div className="flex items-center min-w-0 flex-1 md:flex-none">
              <p className="truncate whitespace-nowrap overflow-hidden min-w-0 flex-1">
                {currentBackup.name}
              </p>
              {currentBackup.completedAt !== null &&
                currentBackup.isSuccessful && (
                  <span className="ml-3 text-xs font-extralight flex-shrink-0">
                    {bytesToString(currentBackup.bytes)}
                  </span>
                )}
            </div>
          </div>
          <p className="mt-1 md:mt-0 text-xs text-neutral-400 font-mono truncate whitespace-nowrap overflow-hidden">
            {currentBackup.checksum}
          </p>
        </div>
      </div>
      <div className="flex-shrink-0 md:w-48 mt-4 md:mt-0 md:ml-8 md:text-center">
        <p
          title={format(
            new Date(currentBackup.createdAt),
            'EEE, MMMM do, yyyy HH:mm:ss'
          )}
          className="text-sm"
        >
          {formatDistanceToNow(new Date(currentBackup.createdAt), {
            includeSeconds: true,
            addSuffix: true,
          })}
        </p>
        <p className="text-xs text-neutral-500 uppercase mt-1">Created</p>
      </div>
      <div
        className="mt-4 md:mt-0 ml-auto md:ml-6 flex-shrink-0"
        style={{ marginRight: '-0.5rem' }}
      >
        {!currentBackup.completedAt ? (
          <div className="p-2 invisible">
            <MoreHorizontalIcon className="h-4 w-4" />
          </div>
        ) : (
          <BackupContextMenu
            backup={currentBackup}
            onBackupRestored={onBackupRestored}
            onBackupDeleted={(backupUuid) => {
              setIsDeleted(true)
              onBackupDeleted?.(backupUuid)
            }}
            onBackupUpdated={(updatedBackup) => setCurrentBackup(updatedBackup)}
          />
        )}
      </div>
    </div>
  )
}
