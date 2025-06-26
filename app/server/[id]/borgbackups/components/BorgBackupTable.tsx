'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import useSWR, { mutate } from 'swr'
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  PlusIcon,
  Loader2,
  RefreshCw,
  Activity,
  Clock,
  Settings,
} from 'lucide-react'
import { toast } from 'sonner'
import { getBackups, createBackup } from '@/api/borg'
import { BorgBackupRow } from './BorgBackupRow'
import { CreateBorgBackupDialog } from './CreateBorgBackupDialog'
import { AdvancedSettingsDialog } from './AdvancedSettingsDialog'
import { borgWebSocketManager } from '@/lib/borgWebSocketManager'

// SWR fetcher function
const borgBackupsFetcher = async (key: string) => {
  const [, token, serverUuid] = key.split('::') // Skip the "backups" prefix
  const response = await getBackups(serverUuid, token)
  if (response.success) {
    // Sort backups by timestamp, latest first
    const sortedBackups = response.data.backups.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    return { ...response, data: { ...response.data, backups: sortedBackups } }
  }
  throw new Error(response.error || 'Failed to fetch borg backups')
}

export function BorgBackupTable() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false)

  // Hardcoded backup limit
  const backupLimit = 50

  const token = user?.token
  const cacheKey =
    token && server?.uuid ? `backups::${token}::${server.uuid}` : null

  // Use SWR for data fetching
  const {
    data: backupsResponse,
    error,
    isLoading,
    isValidating,
    mutate: refreshBackups,
  } = useSWR(cacheKey, borgBackupsFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: true,
    dedupingInterval: 1000, // Reduced to allow more frequent updates
    focusThrottleInterval: 10000,
    refreshInterval: 0, // No automatic refresh - rely on websocket
    keepPreviousData: false, // Don't keep previous data to see updates immediately
    onError: (err) => {
      console.error('Failed to load borg backups:', err)
      toast.error('Failed to fetch borg backups')
    },
    onSuccess: (data) => {
      console.log(
        '[BORG] SWR data updated, backup count:',
        data?.data?.backups?.length || 0
      )
    },
  })

  const backups = backupsResponse?.data?.backups || []
  const repository = backupsResponse?.data?.repository
  const operationData = backupsResponse?.data

  const handleCreateBackup = async (customName?: string) => {
    if (!token || !server?.uuid) return

    try {
      setShowCreateDialog(false)
      const response = await createBackup(server.uuid, token, customName)

      if (response.success) {
        toast.success('Backup creation started successfully')
        // Refresh the list to show any changes
        refreshBackups()
      } else {
        toast.error(response.error || 'Failed to create backup')
      }
    } catch (error: unknown) {
      console.error('Error creating backup:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to create backup'
      toast.error(errorMessage)
    }
  }

  const handleRefresh = () => {
    refreshBackups()
    // Don't show toast immediately - let SWR handle the loading state
  }

  // Register websocket callback for backup operation completion
  const handleBackupOperationComplete = useCallback(() => {
    console.log('[BORG] Backup operation completed, refreshing backup list')
    console.log('[BORG] Cache key:', cacheKey)
    console.log('[BORG] Current backups length:', backups.length)

    // Multiple refresh attempts with increasing delays
    // Immediate attempt
    refreshBackups()
    mutate(cacheKey)

    // First delayed attempt (2 seconds)
    setTimeout(() => {
      console.log(
        '[BORG] Executing first delayed refresh after backup completion'
      )
      refreshBackups()
      mutate(cacheKey)
    }, 2000)

    // Second delayed attempt (5 seconds)
    setTimeout(() => {
      console.log(
        '[BORG] Executing second delayed refresh after backup completion'
      )
      refreshBackups()
      mutate(cacheKey)
    }, 5000)
  }, [cacheKey, backups.length, refreshBackups])

  useEffect(() => {
    console.log(
      '[BORG] Setting up backup operation callback in BorgBackupTable'
    )
    // Register the callback
    borgWebSocketManager.addBackupOperationCallback(
      handleBackupOperationComplete
    )

    // Cleanup on unmount
    return () => {
      console.log(
        '[BORG] Cleaning up backup operation callback in BorgBackupTable'
      )
      borgWebSocketManager.removeBackupOperationCallback(
        handleBackupOperationComplete
      )
    }
  }, [handleBackupOperationComplete])

  if (error) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <p className="text-red-600 mb-4">Failed to load borg backups. BorgBackups was released on June 23, 2025 and may not be available in your location yet.</p>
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

  if (backups.length === 0) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Borg Backups</h2>
            <p className="text-muted-foreground">
              Manage borg backups for your server
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowAdvancedSettings(true)}
              title="Advanced Settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={isValidating}
            >
              {isValidating ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Refresh
            </Button>
            <Button onClick={() => setShowCreateDialog(true)}>
              <PlusIcon className="h-4 w-4 mr-2" />
              Create Backup
            </Button>
          </div>
        </div>

        <div className="bg-card border rounded-lg p-8 text-center">
          <h3 className="text-lg font-semibold mb-2">No borg backups found</h3>
          <p className="text-muted-foreground mb-4">
            You haven’t created any borg backups for this server yet. Borg
            backups provide efficient, secure, and incremental backup storage.
          </p>
          <Button onClick={() => setShowCreateDialog(true)}>
            <PlusIcon className="h-4 w-4 mr-2" />
            Create your first backup
          </Button>
        </div>

        <CreateBorgBackupDialog
          open={showCreateDialog}
          onOpenChange={setShowCreateDialog}
          onConfirm={handleCreateBackup}
        />

        <AdvancedSettingsDialog
          open={showAdvancedSettings}
          onOpenChange={setShowAdvancedSettings}
          onRefresh={refreshBackups}
        />
      </>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Borg Backups</h2>
          <p className="text-muted-foreground">
            Manage borg backups for your server
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowAdvancedSettings(true)}
            title="Advanced Settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={isValidating}
          >
            {isValidating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh
          </Button>
          <Button
            onClick={() => setShowCreateDialog(true)}
            disabled={
              operationData?.is_backup_running ||
              operationData?.is_restore_running ||
              false
            }
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Create Backup
          </Button>
        </div>
      </div>

      {/* Operation Status Banner */}
      {(operationData?.is_backup_running ||
        operationData?.is_restore_running) && (
        <Alert className="mb-6">
          <Activity className="h-4 w-4" />
          <AlertDescription>
            {operationData?.active_operation_type === 'backup' && (
              <span className="flex items-center gap-2">
                <Clock className="h-3 w-3" />
                Backup operation is currently running...
                {repository?.locked && (
                  <span className="text-sm text-muted-foreground ml-4">
                    - Repository is locked during operation
                  </span>
                )}
              </span>
            )}
            {operationData?.active_operation_type === 'restore' && (
              <span className="flex items-center gap-2">
                <Clock className="h-3 w-3" />
                Restore operation is currently running...
                {repository?.locked && (
                  <span className="text-sm text-muted-foreground ml-4">
                    - Repository is locked during operation
                  </span>
                )}
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Desktop Table */}
      <div className="hidden lg:block bg-card">
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-0 max-w-[250px]">
                    Backup Name
                  </TableHead>
                  <TableHead className="w-40">Created</TableHead>
                  <TableHead className="w-24">Size</TableHead>
                  <TableHead className="w-32">Files</TableHead>
                  <TableHead className="w-20">Status</TableHead>
                  <TableHead className="w-20">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {backups.map((backup) => (
                  <BorgBackupRow
                    key={backup.name}
                    backup={backup}
                    onDeleted={refreshBackups}
                    onRestored={refreshBackups}
                    isOperationRunning={
                      operationData?.is_backup_running ||
                      operationData?.is_restore_running ||
                      false
                    }
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="lg:hidden space-y-4 py-0">
        {backups.map((backup) => (
          <BorgBackupRow
            key={backup.name}
            backup={backup}
            onDeleted={refreshBackups}
            onRestored={refreshBackups}
            isMobile
            isOperationRunning={
              operationData?.is_backup_running ||
              operationData?.is_restore_running ||
              false
            }
          />
        ))}
      </div>

      {/* Backup Count and Create Button Footer */}
      <div className="mt-6 sm:flex items-center justify-end">
        {backupLimit > 0 && backups.length > 0 && (
          <p className="text-sm text-muted-foreground mb-4 sm:mr-6 sm:mb-0">
            {backups.length} of {backupLimit} backups have been created for this
            server.
          </p>
        )}
        {backupLimit > 0 && backupLimit > backups.length && (
          <Button
            onClick={() => setShowCreateDialog(true)}
            disabled={
              operationData?.is_backup_running ||
              operationData?.is_restore_running ||
              false
            }
            className="w-full sm:w-auto"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Create Backup
          </Button>
        )}
      </div>

      <CreateBorgBackupDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onConfirm={handleCreateBackup}
      />

      <AdvancedSettingsDialog
        open={showAdvancedSettings}
        onOpenChange={setShowAdvancedSettings}
        onRefresh={refreshBackups}
      />
    </>
  )
}
