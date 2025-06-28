'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { TableCell, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  MoreHorizontal,
  Download,
  RotateCcw,
  Trash2,
  Lock,
  LockOpen,
  Calendar,
  HardDrive,
  Files,
  Loader2,
  FolderOpen,
  Square,
  AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  BorgBackup,
  restoreBackup,
  deleteBackup,
  downloadBackupWithSignedUrl,
  lockBackup,
  unlockBackup,
} from '@/api/borg'
import { formatBytes, formatDate } from './utils'

interface BorgBackupRowProps {
  backup: BorgBackup
  onDeleted: () => void
  onRestored: () => void
  isMobile?: boolean
  isOperationRunning?: boolean
}

export function BorgBackupRow({
  backup,
  onDeleted,
  onRestored,
  isMobile = false,
  isOperationRunning = false,
}: BorgBackupRowProps) {
  const { server, status } = useServerStore()
  const { data: user } = useUserStore()
  const { sendPowerAction } = useWebSocketStore()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Helper to open modals with delay to allow dropdown menu to close
  const openModal = (modalSetter: (value: boolean) => void) => {
    // Add delay to allow dropdown menu to close naturally
    setTimeout(() => {
      modalSetter(true)
    }, 50)
  }

  const handleRestore = async () => {
    if (!user?.token || !server?.uuid) return

    setIsLoading(true)
    try {
      const response = await restoreBackup(server.uuid, backup.name, user.token)

      if (response.success) {
        toast.success('Backup restore initiated successfully')
        onRestored()
      } else {
        toast.error(response.error || 'Failed to restore backup')
      }
    } catch (error: unknown) {
      console.error('Error restoring backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to restore backup'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
      setShowRestoreDialog(false)
    }
  }

  const handleDelete = async () => {
    if (!user?.token || !server?.uuid) return

    setIsLoading(true)
    try {
      const response = await deleteBackup(server.uuid, backup.name, user.token)

      if (response.success) {
        toast.success('Backup deleted successfully')
        onDeleted()
      } else {
        toast.error(response.error || 'Failed to delete backup')
      }
    } catch (error: unknown) {
      console.error('Error deleting backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to delete backup'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
      setShowDeleteDialog(false)
    }
  }

  const handleDownload = async () => {
    if (!user?.token || !server?.uuid) return

    try {
      toast.info('Generating download link...')
      await downloadBackupWithSignedUrl(server.uuid, backup.name, user.token)
      toast.success('Download started')
    } catch (error: unknown) {
      console.error('Error downloading backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to download backup'
      toast.error(errorMessage)
    }
  }

  const handleLock = async () => {
    if (!user?.token || !server?.uuid) return

    setIsLoading(true)
    try {
      const response = await lockBackup(server.uuid, backup.name, user.token)

      if (response.success) {
        toast.success('Backup locked successfully')
        onRestored() // Trigger refresh to update the locked status
      } else {
        toast.error(response.error || 'Failed to lock backup')
      }
    } catch (error: unknown) {
      console.error('Error locking backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to lock backup'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleUnlock = async () => {
    if (!user?.token || !server?.uuid) return

    setIsLoading(true)
    try {
      const response = await unlockBackup(server.uuid, backup.name, user.token)

      if (response.success) {
        toast.success('Backup unlocked successfully')
        onRestored() // Trigger refresh to update the locked status
      } else {
        toast.error(response.error || 'Failed to unlock backup')
      }
    } catch (error: unknown) {
      console.error('Error unlocking backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to unlock backup'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleStopServer = () => {
    sendPowerAction('stop')
    toast.info('Server stop command sent')
  }

  // Format the backup name for display
  const displayName = backup.name.split('::')[1] || backup.name
  const formattedDate = formatDate(backup.timestamp)
  const formattedSize = formatBytes(backup.size)

  if (isMobile) {
    return (
      <Card className="py-0 shadow-none">
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="font-medium truncate" title={displayName}>
                  {displayName}
                </h3>
                {backup.locked && <Lock className="h-4 w-4 text-yellow-500" />}
                <Badge
                  variant={
                    backup.status === 'completed'
                      ? 'default'
                      : backup.status === 'running' ||
                        backup.status === 'restoring'
                      ? 'secondary'
                      : 'outline'
                  }
                  className="text-xs"
                >
                  {backup.status}
                </Badge>
              </div>

              <div className="space-y-1 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3 w-3" />
                  <span>{formattedDate}</span>
                </div>
                <div className="flex items-center gap-2">
                  <HardDrive className="h-3 w-3" />
                  <span>{formattedSize}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Files className="h-3 w-3" />
                  <span>{backup.files.toLocaleString()} files</span>
                </div>
                {backup.progress !== undefined && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span>Progress</span>
                      <span>{backup.progress.toFixed(1)}%</span>
                    </div>
                    <Progress value={backup.progress} className="h-1" />
                  </div>
                )}
                {backup.message && (
                  <div className="text-xs text-muted-foreground">
                    {backup.message}
                  </div>
                )}
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MoreHorizontal className="h-4 w-4" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {isOperationRunning ? (
                  <DropdownMenuItem disabled>
                    <FolderOpen className="h-4 w-4 mr-2" />
                    Browse Files
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link
                      href={`./borgbackups/browse?backup=${encodeURIComponent(
                        backup.name
                      )}`}
                    >
                      <FolderOpen className="h-4 w-4 mr-2" />
                      Browse Files
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={handleDownload}
                  disabled={isOperationRunning}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {backup.locked ? (
                  <DropdownMenuItem
                    onClick={handleUnlock}
                    disabled={isOperationRunning}
                  >
                    <LockOpen className="h-4 w-4 mr-2" />
                    Unlock
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={handleLock}
                    disabled={isOperationRunning}
                  >
                    <Lock className="h-4 w-4 mr-2" />
                    Lock
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => openModal(setShowRestoreDialog)}
                  disabled={isOperationRunning}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Restore
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => openModal(setShowDeleteDialog)}
                  className="text-destructive"
                  disabled={backup.locked || isOperationRunning}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>

        {/* Delete Dialog */}
        <Dialog
          open={showDeleteDialog}
          onOpenChange={(open) => {
            if (!isLoading) {
              setShowDeleteDialog(open)
              if (!open) {
                // Ensure proper cleanup when dialog closes
                document.body.style.pointerEvents = ''
              }
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Backup</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete the backup “{displayName}”? This
                action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Restore Dialog */}
        <Dialog
          open={showRestoreDialog}
          onOpenChange={(open) => {
            if (!isLoading) {
              setShowRestoreDialog(open)
              if (!open) {
                // Ensure proper cleanup when dialog closes
                document.body.style.pointerEvents = ''
              }
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Restore Backup</DialogTitle>
              <DialogDescription>
                Are you sure you want to restore from backup “{displayName}”?
                This will overwrite your current server data.
              </DialogDescription>
            </DialogHeader>
            {status && status !== 'offline' && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Your server is currently {status}. While you can still
                  restore, it’s recommended to stop the server first to prevent
                  data corruption.
                  <Button
                    variant="destructive"
                    size="sm"
                    className="mt-2 ml-0"
                    onClick={handleStopServer}
                    disabled={
                      status === 'stopping' || server?.isNodeUnderMaintenance
                    }
                  >
                    <Square className="h-4 w-4 mr-2" />
                    Stop Server
                  </Button>
                  <p className="mt-2">
                    And please do not turn on your server until the restore is
                    complete.
                  </p>
                </AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowRestoreDialog(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button onClick={handleRestore} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Restoring...
                  </>
                ) : (
                  'Restore'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    )
  }

  return (
    <>
      <TableRow>
        <TableCell className="min-w-0 max-w-[250px]">
          <div className="flex items-center gap-2">
            <div className="font-medium truncate" title={displayName}>
              {displayName}
            </div>
            {backup.locked && (
              <Lock className="h-4 w-4 text-yellow-500 shrink-0" />
            )}
          </div>
        </TableCell>
        <TableCell>{formattedDate}</TableCell>
        <TableCell>{formattedSize}</TableCell>
        <TableCell>{backup.files.toLocaleString()}</TableCell>
        <TableCell>
          <div className="space-y-1">
            <Badge
              variant={
                backup.status === 'completed'
                  ? 'default'
                  : backup.status === 'running' || backup.status === 'restoring'
                  ? 'secondary'
                  : 'outline'
              }
            >
              {backup.status}
            </Badge>
          </div>
        </TableCell>
        <TableCell>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MoreHorizontal className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isOperationRunning ? (
                <DropdownMenuItem disabled>
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Browse Files
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem asChild>
                  <Link
                    href={`/server/${
                      server?.id
                    }/borgbackups/browse?backup=${encodeURIComponent(
                      backup.name
                    )}`}
                  >
                    <FolderOpen className="h-4 w-4 mr-2" />
                    Browse Files
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={handleDownload}
                disabled={isOperationRunning}
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {backup.locked ? (
                <DropdownMenuItem
                  onClick={handleUnlock}
                  disabled={isOperationRunning}
                >
                  <LockOpen className="h-4 w-4 mr-2" />
                  Unlock
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={handleLock}
                  disabled={isOperationRunning}
                >
                  <Lock className="h-4 w-4 mr-2" />
                  Lock
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => openModal(setShowRestoreDialog)}
                disabled={isOperationRunning}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Restore
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => openModal(setShowDeleteDialog)}
                className="text-destructive"
                disabled={backup.locked || isOperationRunning}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>

      {/* Delete Dialog */}
      <Dialog
        open={showDeleteDialog}
        onOpenChange={(open) => {
          if (!isLoading) {
            setShowDeleteDialog(open)
            if (!open) {
              // Ensure proper cleanup when dialog closes
              document.body.style.pointerEvents = ''
            }
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Backup</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the backup “{displayName}”? This
              action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restore Dialog */}
      <Dialog
        open={showRestoreDialog}
        onOpenChange={(open) => {
          if (!isLoading) {
            setShowRestoreDialog(open)
            if (!open) {
              // Ensure proper cleanup when dialog closes
              document.body.style.pointerEvents = ''
            }
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Backup</DialogTitle>
            <DialogDescription>
              Are you sure you want to restore from backup “{displayName}”? This
              will overwrite your current server data.
            </DialogDescription>
          </DialogHeader>
          {status && status !== 'offline' && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Your server is currently {status}. While you can still restore,
                it’s recommended to stop the server first to prevent data
                corruption.
                <Button
                  variant="destructive"
                  size="sm"
                  className="mt-2 ml-0"
                  onClick={handleStopServer}
                  disabled={
                    status === 'stopping' || server?.isNodeUnderMaintenance
                  }
                >
                  <Square className="h-4 w-4 mr-2" />
                  Stop Server
                </Button>
                <p className="mt-2">
                  And please do not turn on your server until the restore is
                  complete.
                </p>
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowRestoreDialog(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button onClick={handleRestore} disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Restoring...
                </>
              ) : (
                'Restore'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
