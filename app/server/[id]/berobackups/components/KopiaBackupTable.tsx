'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useEffectiveBeroRegion } from '@/stores/beroRegionStore'
import useSWR from 'swr'
import {
  getBackups,
  createBackup,
  bulkDeleteBackups,
  getTasks,
  getPolicy,
  KopiaSnapshot,
  KopiaPolicy,
} from '@/api/kopia'
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  PlusIcon,
  Loader2,
  RefreshCw,
  Trash2,
  Calendar,
  Archive,
  RotateCcw,
  MoreHorizontal,
  FolderOpen,
  Download,
  Pin,
  PinOff,
  AlertTriangle,
  Clock,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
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
import Link from 'next/link'
import {
  updateBackup,
  pinBackup,
  unpinBackup,
  deleteBackup,
  getDownloadUrl,
} from '@/api/kopia'
import { KopiaBackupRow } from './KopiaBackupRow'
import { KopiaBackupPolicyDialog } from './KopiaBackupPolicyDialog'
import { KopiaTasksSection } from './KopiaTasksSection'
import { KopiaRestoreDialog } from './KopiaRestoreDialog'
import { BeroRegionSelector } from './BeroRegionSelector'
import {
  formatBytes,
  formatDate,
  formatNumber,
  parseRetentionReason,
  formatRelativeTime,
} from './utils'

// SWR fetcher
const backupsFetcher = async (key: string) => {
  const [, token, serverUuid] = key.split('::')
  const response = await getBackups(serverUuid, token)

  // Sort by start_time descending (latest first)
  const sortedSnapshots = [...response.snapshots].sort(
    (a, b) =>
      new Date(b.start_time).getTime() - new Date(a.start_time).getTime()
  )

  return { ...response, snapshots: sortedSnapshots }
}

export function KopiaBackupTable() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isCreating, setIsCreating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showPolicyDialog, setShowPolicyDialog] = useState(false)
  const [hasRunningTasks, setHasRunningTasks] = useState(false)
  const [policy, setPolicy] = useState<KopiaPolicy | null>(null)

  // Ref for triggering immediate task refresh
  const refreshTasksRef = useRef<(() => void) | null>(null)

  const token = user?.token
  const cacheKey =
    token && server?.uuid ? `kopia::${token}::${server.uuid}` : null

  // Fetch policy
  const refetchPolicy = useCallback(async () => {
    if (!server?.uuid || !token) return
    try {
      const data = await getPolicy(server.uuid, token)
      setPolicy(data)
    } catch (error) {
      console.error('Failed to fetch policy:', error)
    }
  }, [server?.uuid, token])

  // Fetch policy on mount and when server changes
  useEffect(() => {
    refetchPolicy()
  }, [refetchPolicy])

  // Use backend-provided values directly (no frontend calculation)
  const maxBackups = policy?.keep_latest ?? 30
  const pinnedCount = policy?.pinned_count ?? 0

  // Fetch backups with SWR
  const {
    data: backupsData,
    error,
    isLoading,
    isValidating,
    mutate: refreshBackups,
  } = useSWR(cacheKey, backupsFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 1000,
    refreshInterval: 0,
    onError: (err) => {
      console.error('Failed to load kopia backups:', err)
      toast.error('Failed to fetch backups')
    },
  })

  const snapshots = backupsData?.snapshots || []
  const nextSnapshotTime = backupsData?.next_snapshot_time || null

  // Check if automatic backups are configured
  const hasAutomaticBackups =
    policy?.snapshot_interval_seconds && policy.snapshot_interval_seconds > 0

  // Check for running tasks periodically
  const checkRunningTasks = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    try {
      const tasks = await getTasks(server.uuid, user.token)
      setHasRunningTasks(tasks.some((t) => t.status === 'RUNNING'))
    } catch {
      // Ignore errors
    }
  }, [server?.uuid, user?.token])

  useEffect(() => {
    checkRunningTasks()
    const interval = setInterval(checkRunningTasks, 2000)
    return () => clearInterval(interval)
  }, [checkRunningTasks])

  // Handle task completion - refresh backups
  const handleTaskComplete = useCallback(() => {
    refreshBackups()
  }, [refreshBackups])

  // Combined refresh for backups and policy (used after pin/unpin)
  const handleRefreshAll = useCallback(() => {
    refreshBackups()
    refetchPolicy()
  }, [refreshBackups, refetchPolicy])

  // Selection handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      // Select all non-pinned snapshots
      const selectableIds = snapshots
        .filter((s) => !s.is_pinned)
        .map((s) => s.id)
      setSelectedIds(new Set(selectableIds))
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev)
      if (checked) {
        newSet.add(id)
      } else {
        newSet.delete(id)
      }
      return newSet
    })
  }

  // Create backup
  const handleCreateBackup = async () => {
    if (!server?.uuid || !user?.token) return

    setIsCreating(true)
    try {
      const response = await createBackup(server.uuid, user.token)
      if (response.success) {
        toast.success('Backup started')
        // Immediately refresh tasks to show the new running task
        refreshTasksRef.current?.()
      } else {
        toast.error(response.message || 'Failed to create backup')
      }
    } catch (error: unknown) {
      console.error('Failed to create backup:', error)
      const message =
        error instanceof Error ? error.message : 'Failed to create backup'
      toast.error(message)
    } finally {
      setIsCreating(false)
    }
  }

  // Bulk delete
  const handleBulkDelete = async () => {
    if (!server?.uuid || !user?.token || selectedIds.size === 0) return

    setIsDeleting(true)
    try {
      const response = await bulkDeleteBackups(
        server.uuid,
        Array.from(selectedIds),
        user.token
      )

      if (response.success) {
        const message = response.skipped_pinned?.length
          ? `Deleted ${response.deleted_count} backup(s), skipped ${response.skipped_pinned.length} pinned`
          : `Deleted ${response.deleted_count} backup(s)`
        toast.success(message)
        setSelectedIds(new Set())
        refreshBackups()
      } else {
        toast.error(response.message || 'Failed to delete backups')
      }
    } catch (error: unknown) {
      console.error('Failed to bulk delete:', error)
      const message =
        error instanceof Error ? error.message : 'Failed to delete backups'
      toast.error(message)
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  // Compute selectability
  const selectableSnapshots = snapshots.filter((s) => !s.is_pinned)
  const allSelected =
    selectableSnapshots.length > 0 &&
    selectableSnapshots.every((s) => selectedIds.has(s.id))
  const someSelected = selectableSnapshots.some((s) => selectedIds.has(s.id))

  if (error) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <p className="text-red-600 mb-4">
            Failed to load Bero backups. Please try again.
          </p>
          <Button
            onClick={() => refreshBackups()}
            variant="outline"
            disabled={isValidating}
          >
            {isValidating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <>
      {/* Tasks Section */}
      <KopiaTasksSection
        onTaskComplete={handleTaskComplete}
        refreshRef={refreshTasksRef}
      />

      {/* No Schedule Warning */}
      {policy && !hasAutomaticBackups && (
        <div className="flex items-center gap-2 p-3 mb-6 mt-2 bg-red-500/10 border border-red-500/30 rounded-lg text-red-600 dark:text-red-400">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm font-medium">
            No automatic backup schedule configured.{' '}
            <button
              onClick={() => setShowPolicyDialog(true)}
              className="underline hover:no-underline cursor-pointer"
            >
              Please setup automatic backups.
            </button>
          </p>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            Bero Backups
            <span className="text-base font-normal text-muted-foreground">
              ({snapshots.length} out of {maxBackups} backups
              {pinnedCount > 0 && `, ${pinnedCount} pinned`})
            </span>
          </h2>
          {nextSnapshotTime && hasAutomaticBackups && (
            <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-1">
              <Clock className="h-3.5 w-3.5" />
              Next backup {formatRelativeTime(nextSnapshotTime)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Bulk Delete */}
          {selectedIds.size > 0 && (
            <Button
              variant="destructive"
              onClick={() => setShowDeleteDialog(true)}
              disabled={isDeleting || hasRunningTasks}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete {selectedIds.size} backup
              {selectedIds.size !== 1 ? 's' : ''}
            </Button>
          )}

          {/* Download region selector */}
          <BeroRegionSelector />

          {/* Schedule Button */}
          <Button variant="outline" onClick={() => setShowPolicyDialog(true)}>
            <Calendar className="h-4 w-4 mr-2" />
            Backup Schedule
          </Button>

          {/* Refresh */}
          <Button
            variant="outline"
            onClick={() => refreshBackups()}
            disabled={isValidating}
          >
            {isValidating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh
          </Button>

          {/* Create Backup */}
          <Button
            onClick={handleCreateBackup}
            disabled={
              isCreating || hasRunningTasks || snapshots.length >= maxBackups
            }
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <PlusIcon className="h-4 w-4 mr-2" />
            )}
            Create Backup
          </Button>
        </div>
      </div>

      {/* Empty State */}
      {snapshots.length === 0 ? (
        <div className="bg-card border rounded-lg p-8 text-center">
          <Archive className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No backups yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first backup to protect your server data.
          </p>
          <Button
            onClick={handleCreateBackup}
            disabled={isCreating || hasRunningTasks}
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <PlusIcon className="h-4 w-4 mr-2" />
            )}
            Create your first backup
          </Button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-card">
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table className="min-w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={allSelected}
                          onCheckedChange={handleSelectAll}
                          aria-label="Select all"
                          {...(someSelected && !allSelected
                            ? { 'data-state': 'indeterminate' }
                            : {})}
                        />
                      </TableHead>
                      <TableHead className="min-w-[160px]">
                        Start Time
                      </TableHead>
                      <TableHead className="min-w-[200px]">
                        Root Entry
                      </TableHead>
                      <TableHead className="min-w-[120px]">Retention</TableHead>
                      <TableHead className="w-24">Size</TableHead>
                      <TableHead className="w-20">Files</TableHead>
                      <TableHead className="w-20">Dirs</TableHead>
                      <TableHead className="w-12">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {snapshots.map((snapshot) => (
                      <KopiaBackupRow
                        key={snapshot.id}
                        snapshot={snapshot}
                        isSelected={selectedIds.has(snapshot.id)}
                        onSelectChange={(selected) =>
                          handleSelectOne(snapshot.id, selected)
                        }
                        onRefresh={handleRefreshAll}
                        isOperationRunning={hasRunningTasks}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden space-y-4">
            {snapshots.map((snapshot) => (
              <MobileBackupCard
                key={snapshot.id}
                snapshot={snapshot}
                isSelected={selectedIds.has(snapshot.id)}
                onSelectChange={(selected) =>
                  handleSelectOne(snapshot.id, selected)
                }
                onRefresh={handleRefreshAll}
                isOperationRunning={hasRunningTasks}
              />
            ))}
          </div>
        </>
      )}

      {/* Bulk Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Selected Backups</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedIds.size} selected backup
              {selectedIds.size !== 1 ? 's' : ''}? This action cannot be undone.
              Pinned backups will be skipped.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Policy Dialog */}
      <KopiaBackupPolicyDialog
        open={showPolicyDialog}
        onOpenChange={setShowPolicyDialog}
        onPolicyUpdated={() => {
          refreshBackups()
          refetchPolicy()
        }}
      />
    </>
  )
}

// Mobile Card Component
function MobileBackupCard({
  snapshot,
  isSelected,
  onSelectChange,
  onRefresh,
  isOperationRunning,
}: {
  snapshot: KopiaSnapshot
  isSelected: boolean
  onSelectChange: (selected: boolean) => void
  onRefresh: () => void
  isOperationRunning: boolean
}) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  // Subscribe to the active download region so the anchor `href` below
  // re-renders whenever the user (or the auto-pick) changes regions.
  const effectiveRegion = useEffectiveBeroRegion()

  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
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

  const openModal = (modalSetter: (value: boolean) => void) => {
    setTimeout(() => modalSetter(true), 50)
  }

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
    <div
      className={`bg-card border rounded-lg p-4 space-y-3 ${
        isSelected ? 'ring-2 ring-primary' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Checkbox
            checked={isSelected}
            onCheckedChange={(checked) => onSelectChange(!!checked)}
            disabled={snapshot.is_pinned}
          />
          <div>
            <p className="font-medium text-sm">
              {formatDate(snapshot.start_time)}
            </p>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <code className="text-xs text-muted-foreground cursor-help">
                    {snapshot.root_entry}
                  </code>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="font-mono text-xs">
                  <p>Snapshot ID:</p>
                  <p>{snapshot.id}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Actions Dropdown */}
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
            <DropdownMenuItem asChild disabled={isOperationRunning}>
              <Link href={browseUrl}>
                <FolderOpen className="h-4 w-4 mr-2" />
                Browse
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              asChild
              disabled={isOperationRunning || isLoading || !server?.uuid}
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
            <DropdownMenuItem
              onClick={handlePin}
              disabled={isOperationRunning || isLoading}
            >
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
            <DropdownMenuItem
              onClick={() => openModal(setShowRestoreDialog)}
              disabled={isOperationRunning}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Restore
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => openModal(setShowDeleteDialog)}
              disabled={snapshot.is_pinned || isOperationRunning}
              className="text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Retention Badges */}
      <div className="flex flex-wrap gap-1">
        {snapshot.retention_reasons.map((reason: string, i: number) => {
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

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-sm text-muted-foreground">
        <div>
          <span className="block text-xs">Size</span>
          <span className="font-medium text-foreground">
            {formatBytes(snapshot.summary.size)}
          </span>
        </div>
        <div>
          <span className="block text-xs">Files</span>
          <span className="font-medium text-foreground">
            {formatNumber(snapshot.summary.files)}
          </span>
        </div>
        <div>
          <span className="block text-xs">Dirs</span>
          <span className="font-medium text-foreground">
            {formatNumber(snapshot.summary.dirs)}
          </span>
        </div>
      </div>

      {/* Description Field */}
      <div className="relative">
        <Input
          value={description}
          onChange={(e) => handleDescriptionChange(e.target.value)}
          onBlur={handleDescriptionBlur}
          onFocus={handleDescriptionFocus}
          placeholder="Add description..."
          className="h-8 text-sm"
          disabled={isOperationRunning}
        />
        {isSavingDescription && (
          <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-muted-foreground" />
        )}
      </div>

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

      <KopiaRestoreDialog
        snapshot={snapshot}
        open={showRestoreDialog}
        onOpenChange={setShowRestoreDialog}
        onRestored={onRefresh}
      />
    </div>
  )
}
