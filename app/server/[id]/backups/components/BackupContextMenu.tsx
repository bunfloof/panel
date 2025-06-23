'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import {
  DownloadCloudIcon,
  BoxIcon,
  TrashIcon,
  LockIcon,
  UnlockIcon,
  MoreHorizontalIcon,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ServerBackup } from '@/api/server/types'
import {
  getBackupDownloadUrl,
  deleteBackup,
  restoreServerBackup,
  lockBackup,
} from '@/api/server/backups'
import { useServerStore } from '@/stores/serverStore'

interface ApiErrorResponse {
  response?: {
    data?: {
      errors?: Array<{
        detail?: string
      }>
    }
  }
  message?: string
}

// Helper function to extract error message from API response
const extractErrorMessage = (error: unknown): string => {
  const apiError = error as ApiErrorResponse

  // Check if it's an Axios error with a response
  if (
    apiError.response?.data?.errors &&
    apiError.response.data.errors.length > 0
  ) {
    return apiError.response.data.errors[0].detail || 'Unknown error occurred'
  }

  // Fallback to error message or generic message
  return apiError.message || 'Failed to complete operation'
}

interface BackupContextMenuProps {
  backup: ServerBackup
  onBackupUpdated?: (backup: ServerBackup) => void
  onBackupRestored?: () => void
  onBackupDeleted?: (backupUuid: string) => void
}

export function BackupContextMenu({
  backup,
  onBackupUpdated,
  onBackupRestored,
  onBackupDeleted,
}: BackupContextMenuProps) {
  const params = useParams()
  const { server, setStatus, setServer } = useServerStore()
  const serverId = server?.uuid || (params?.id as string)

  const [isLoading, setIsLoading] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false)
  const [truncateFiles, setTruncateFiles] = useState(false)

  // In a real implementation, you would check permissions
  // For now, we'll assume all permissions are granted
  const canDownload = true
  const canRestore = true
  const canDelete = true

  const openDialog = (
    setDialogState: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    // First close the dropdown to prevent focus issues
    setDropdownOpen(false)
    // Then open the dialog
    setDialogState(true)
  }

  const handleDownload = async () => {
    setIsLoading(true)
    try {
      const url = await getBackupDownloadUrl(serverId, backup.uuid)
      window.location.href = url
    } catch (error) {
      const errorMessage = extractErrorMessage(error)
      toast.error(`Failed to download backup: ${errorMessage}`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    setIsLoading(true)
    try {
      await deleteBackup(serverId, backup.uuid)
      toast.success('Backup has been deleted')

      // Notify parent that backup was deleted
      onBackupDeleted?.(backup.uuid)
    } catch (error) {
      const errorMessage = extractErrorMessage(error)
      toast.error(`Failed to delete backup: ${errorMessage}`)
    } finally {
      setIsLoading(false)
      setDeleteDialogOpen(false)
    }
  }

  const handleRestore = async () => {
    setIsLoading(true)
    try {
      await restoreServerBackup(serverId, backup.uuid, truncateFiles)
      toast.success('Server is being restored from backup')

      // Update server status in the store
      setStatus('restoring_backup')

      // Also update the server object with isInstalling set to true
      // This is needed because the conflict state checks this property
      if (server) {
        const updatedServer = {
          ...server,
          isInstalling: true, // Consider the server as "installing" while restoring
        }
        setServer(updatedServer)
      }

      // Call the parent's onBackupRestored callback to trigger a server state refresh
      onBackupRestored?.()
    } catch (error) {
      const errorMessage = extractErrorMessage(error)
      toast.error(`Failed to restore backup: ${errorMessage}`)
    } finally {
      setIsLoading(false)
      setRestoreDialogOpen(false)
    }
  }

  // Split into two separate functions to avoid circular references
  const handleLockAction = async () => {
    setIsLoading(true)
    try {
      // Use the lockBackup API function instead of mocking the implementation
      await lockBackup(serverId, backup.uuid)

      // Update the local backup object to reflect the state change
      const updatedBackup = { ...backup, isLocked: !backup.isLocked }

      toast.success(
        `Backup ${updatedBackup.isLocked ? 'locked' : 'unlocked'} successfully`
      )
      onBackupUpdated?.(updatedBackup)
    } catch (error) {
      const errorMessage = extractErrorMessage(error)
      toast.error(
        `Failed to ${
          backup.isLocked ? 'unlock' : 'lock'
        } backup: ${errorMessage}`
      )
    } finally {
      setIsLoading(false)
      setUnlockDialogOpen(false)
    }
  }

  const handleToggleLock = () => {
    if (backup.isLocked) {
      openDialog(setUnlockDialogOpen)
    } else {
      handleLockAction()
    }
  }

  if (!backup.isSuccessful) {
    return (
      <button
        onClick={() => openDialog(setDeleteDialogOpen)}
        className="text-gray-200 transition-colors duration-150 hover:text-gray-100 p-2"
        disabled={isLoading}
      >
        <TrashIcon className="h-4 w-4" />
      </button>
    )
  }

  return (
    <>
      <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
        <DropdownMenuTrigger asChild>
          <button className="text-gray-200 transition-colors duration-150 hover:text-gray-100 p-2">
            <MoreHorizontalIcon className="h-4 w-4 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canDownload && (
            <DropdownMenuItem onClick={handleDownload} disabled={isLoading}>
              <DownloadCloudIcon className="h-4 w-4 mr-2" />
              <span>Download</span>
            </DropdownMenuItem>
          )}

          {canRestore && (
            <DropdownMenuItem
              onClick={() => openDialog(setRestoreDialogOpen)}
              disabled={isLoading}
            >
              <BoxIcon className="h-4 w-4 mr-2" />
              <span>Restore</span>
            </DropdownMenuItem>
          )}

          {canDelete && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  setDropdownOpen(false)
                  handleToggleLock()
                }}
                disabled={isLoading}
              >
                {backup.isLocked ? (
                  <>
                    <UnlockIcon className="h-4 w-4 mr-2" />
                    <span>Unlock</span>
                  </>
                ) : (
                  <>
                    <LockIcon className="h-4 w-4 mr-2" />
                    <span>Lock</span>
                  </>
                )}
              </DropdownMenuItem>

              {!backup.isLocked && (
                <DropdownMenuItem
                  onClick={() => openDialog(setDeleteDialogOpen)}
                  disabled={isLoading}
                  className="text-red-500"
                >
                  <TrashIcon className="h-4 w-4 mr-2" />
                  <span>Delete</span>
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Restore confirmation modal */}
      <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore server?</DialogTitle>
            <DialogDescription>
              All server files will be restored to the state they were in when
              this backup was created. This cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 my-6">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="truncate-files"
                checked={truncateFiles}
                onCheckedChange={(checked) =>
                  setTruncateFiles(checked === true)
                }
              />
              <Label htmlFor="truncate-files">
                Delete all files before restoring backup
              </Label>
            </div>
            <p className="text-sm text-neutral-400 ml-6">
              By default, the restoration process only adds or replaces files
              that exist in the backup. Enabling this option will delete all
              existing files first.
            </p>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={isLoading}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleRestore}
              disabled={isLoading}
              className="ml-2"
            >
              {isLoading ? 'Restoring...' : 'Restore backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation modal */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete backup?</DialogTitle>
            <DialogDescription>
              This backup will be permanently deleted and cannot be recovered.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={isLoading}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleDelete}
              disabled={isLoading}
              variant="destructive"
              className="ml-2"
            >
              {isLoading ? 'Deleting...' : 'Delete backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unlock confirmation modal */}
      <Dialog open={unlockDialogOpen} onOpenChange={setUnlockDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unlock backup?</DialogTitle>
            <DialogDescription>
              Unlocking this backup will allow it to be deleted. This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" disabled={isLoading}>
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleLockAction}
              disabled={isLoading}
              className="ml-2"
            >
              {isLoading ? 'Unlocking...' : 'Unlock backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
