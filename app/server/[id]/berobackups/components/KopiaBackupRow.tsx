'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useEffectiveBeroRegion } from '@/stores/beroRegionStore'
import Link from 'next/link'
import {
  updateBackup,
  pinBackup,
  unpinBackup,
  deleteBackup,
  getDownloadUrl,
  KopiaSnapshot,
} from '@/api/kopia'
import { TableCell, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  MoreHorizontal,
  FolderOpen,
  Download,
  Pin,
  PinOff,
  RotateCcw,
  Trash2,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  formatBytes,
  formatDate,
  formatNumber,
  parseRetentionReason,
} from './utils'
import { KopiaRestoreDialog } from './KopiaRestoreDialog'

interface KopiaBackupRowProps {
  snapshot: KopiaSnapshot
  isSelected: boolean
  onSelectChange: (selected: boolean) => void
  onRefresh: () => void
  isOperationRunning?: boolean
}

export function KopiaBackupRow({
  snapshot,
  isSelected,
  onSelectChange,
  onRefresh,
  isOperationRunning = false,
}: KopiaBackupRowProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  // Subscribe to the active download region so the anchor `href` below
  // re-renders whenever the user (or the auto-pick) changes regions.
  const effectiveRegion = useEffectiveBeroRegion()

  const [isLoading, setIsLoading] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)

  // Description editing state
  const [description, setDescription] = useState(snapshot.description || '')
  const [isSavingDescription, setIsSavingDescription] = useState(false)
  const isFocusedRef = useRef(false)
  const pendingValueRef = useRef<string | null>(null)

  // Update local description when snapshot changes (only if not focused)
  useEffect(() => {
    if (!isFocusedRef.current) {
      setDescription(snapshot.description || '')
    }
  }, [snapshot.description])

  // Save description to server
  const saveDescription = async (value: string) => {
    if (!server?.uuid || !user?.token) return
    if (value === snapshot.description) return

    setIsSavingDescription(true)
    pendingValueRef.current = value
    try {
      await updateBackup(server.uuid, snapshot.id, value, user.token)
      // After update, the snapshot ID changes, so we need to refresh
      onRefresh()
    } catch (error) {
      console.error('Failed to update description:', error)
      toast.error('Failed to save description')
      // Revert on error only if user hasn't changed it since
      if (pendingValueRef.current === value) {
        setDescription(snapshot.description || '')
      }
    } finally {
      setIsSavingDescription(false)
      pendingValueRef.current = null
    }
  }

  // Handle description input change
  const handleDescriptionChange = (value: string) => {
    setDescription(value)
  }

  // Save on blur (when user clicks away)
  const handleDescriptionBlur = () => {
    isFocusedRef.current = false
    if (description !== snapshot.description) {
      saveDescription(description)
    }
  }

  const handleDescriptionFocus = () => {
    isFocusedRef.current = true
  }

  const handlePin = async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      if (snapshot.is_pinned) {
        await unpinBackup(server.uuid, snapshot.id, user.token)
        toast.success('Backup unpinned')
      } else {
        await pinBackup(server.uuid, snapshot.id, user.token)
        toast.success('Backup pinned')
      }
      onRefresh()
    } catch (error) {
      console.error('Failed to toggle pin:', error)
      toast.error(`Failed to ${snapshot.is_pinned ? 'unpin' : 'pin'} backup`)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      await deleteBackup(server.uuid, snapshot.id, user.token)
      toast.success('Backup deleted')
      onRefresh()
    } catch (error) {
      console.error('Failed to delete backup:', error)
      toast.error('Failed to delete backup')
    } finally {
      setIsLoading(false)
      setShowDeleteDialog(false)
    }
  }

  // Build browse URL
  const browseUrl = `/server/${server?.id}/berobackups/browse?snapshot=${snapshot.id}`

  // Build the download URL ahead of time so the menu item is a real anchor
  // and users can right-click → "Copy link address".
  const downloadFilename = (() => {
    const date = new Date(snapshot.start_time).toISOString().split('T')[0]
    return `backup_${date}_${snapshot.root_entry.slice(0, 8)}.tar`
  })()
  const downloadUrl = server?.uuid
    ? getDownloadUrl(
        server.uuid,
        snapshot.id,
        snapshot.root_entry,
        downloadFilename,
        effectiveRegion.url
      )
    : '#'

  return (
    <>
      <TableRow className={isSelected ? 'bg-muted/50' : undefined}>
        {/* Checkbox */}
        <TableCell className="w-12">
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelectChange(!!checked)}
            disabled={snapshot.is_pinned}
            aria-label="Select backup"
          />
        </TableCell>

        {/* Start Time */}
        <TableCell className="min-w-[160px]">
          <Link
            href={browseUrl}
            className="text-sm hover:text-primary hover:underline cursor-pointer transition-colors"
          >
            {formatDate(snapshot.start_time)}
          </Link>
        </TableCell>

        {/* Root Entry & Description */}
        <TableCell className="min-w-[200px]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <code className="text-xs text-muted-foreground font-mono cursor-help hover:text-foreground transition-colors">
                      {snapshot.root_entry}
                    </code>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="font-mono text-xs">
                    <p>Snapshot ID:</p>
                    <p>{snapshot.id}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              {snapshot.is_pinned && (
                <Pin className="h-3 w-3 text-yellow-500" />
              )}
            </div>
            <div className="relative">
              <Input
                value={description}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                onBlur={handleDescriptionBlur}
                onFocus={handleDescriptionFocus}
                placeholder="Add description..."
                className="h-7 text-xs"
                disabled={isOperationRunning}
              />
              {isSavingDescription && (
                <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-muted-foreground" />
              )}
            </div>
          </div>
        </TableCell>

        {/* Retention */}
        <TableCell className="min-w-[120px]">
          <div className="flex flex-wrap gap-1">
            {snapshot.retention_reasons.map((reason, i) => {
              const { label, variant } = parseRetentionReason(reason)
              return (
                <Badge key={i} variant={variant} className="text-xs">
                  {label}
                </Badge>
              )
            })}
            {snapshot.is_pinned && (
              <Badge variant="default" className="text-xs bg-yellow-600">
                do-not-delete
              </Badge>
            )}
          </div>
        </TableCell>

        {/* Size */}
        <TableCell className="w-24">
          <span className="text-sm">{formatBytes(snapshot.summary.size)}</span>
        </TableCell>

        {/* Files */}
        <TableCell className="w-20">
          <span className="text-sm">
            {formatNumber(snapshot.summary.files)}
          </span>
        </TableCell>

        {/* Dirs */}
        <TableCell className="w-20">
          <span className="text-sm">{formatNumber(snapshot.summary.dirs)}</span>
        </TableCell>

        {/* Actions */}
        <TableCell className="w-12">
          <DropdownMenu modal={false}>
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
              <DropdownMenuItem asChild>
                <Link href={browseUrl}>
                  <FolderOpen className="h-4 w-4 mr-2" />
                  Browse
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                disabled={isLoading || !server?.uuid}
              >
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => toast.success('Download started')}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </a>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handlePin} disabled={isLoading}>
                {snapshot.is_pinned ? (
                  <>
                    <PinOff className="h-4 w-4 mr-2" />
                    Unpin
                  </>
                ) : (
                  <>
                    <Pin className="h-4 w-4 mr-2" />
                    Pin
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setShowRestoreDialog(true)}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Restore
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setShowDeleteDialog(true)}
                disabled={
                  snapshot.is_pinned ||
                  (isOperationRunning &&
                    snapshot.retention_reasons.includes('incomplete'))
                }
                className="text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </TableCell>
      </TableRow>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={showDeleteDialog}
        onOpenChange={(open) => {
          if (!isLoading) setShowDeleteDialog(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Backup</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this backup from{' '}
              {formatDate(snapshot.start_time)}? This action cannot be undone.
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
      <KopiaRestoreDialog
        snapshot={snapshot}
        open={showRestoreDialog}
        onOpenChange={setShowRestoreDialog}
        onRestored={onRefresh}
      />
    </>
  )
}
