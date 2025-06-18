'use client'

import { useState } from 'react'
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
import { PlusIcon, Loader2, RefreshCw, Activity, Clock } from 'lucide-react'
import { toast } from 'sonner'
import {
  getBackups,
  createBackup,
  BorgBackupListResponse,
  BorgRepository,
} from '@/api/borg'
import { BorgBackupRow } from './BorgBackupRow'
import { CreateBorgBackupDialog } from './CreateBorgBackupDialog'

// SWR fetcher function
const borgBackupsFetcher = async (key: string) => {
  const [token, serverUuid] = key.split('::')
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

  const token = user?.token
  const cacheKey = token && server?.uuid ? `${token}::${server.uuid}` : null

  // Use SWR for data fetching
  const {
    data: backupsResponse,
    error,
    isLoading,
    mutate: refreshBackups,
  } = useSWR(cacheKey, borgBackupsFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: true,
    dedupingInterval: 5000,
    focusThrottleInterval: 10000,
    refreshInterval: 10000, // Refresh every 10 seconds
    onError: (err) => {
      console.error('Failed to load borg backups:', err)
      toast.error('Failed to fetch borg backups')
    },
  })

  const backups = backupsResponse?.data?.backups || []
  const repository = backupsResponse?.data?.repository
  const operationData = backupsResponse?.data

  const handleCreateBackup = async () => {
    if (!token || !server?.uuid) return

    try {
      setShowCreateDialog(false)
      const response = await createBackup(server.uuid, token)

      if (response.success) {
        toast.success('Backup creation started successfully')
        // Refresh the list to show any changes
        refreshBackups()
      } else {
        toast.error(response.error || 'Failed to create backup')
      }
    } catch (error: any) {
      console.error('Error creating backup:', error)
      toast.error(error.message || 'Failed to create backup')
    }
  }

  const handleRefresh = () => {
    refreshBackups()
    toast.success('Refreshing backup list...')
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <p className="text-red-600 mb-4">Failed to load borg backups</p>
          <Button onClick={() => refreshBackups()} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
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
            <Button variant="outline" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4 mr-2" />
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
            You haven't created any borg backups for this server yet. Borg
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
      </>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Borg Backups</h2>
          <p className="text-muted-foreground">
            Manage borg backups for your server ({backups.length} backup
            {backups.length !== 1 ? 's' : ''})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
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
              </span>
            )}
            {operationData?.active_operation_type === 'restore' && (
              <span className="flex items-center gap-2">
                <Clock className="h-3 w-3" />
                Restore operation is currently running...
              </span>
            )}
            {repository?.locked && (
              <span className="text-sm text-muted-foreground ml-4">
                Repository is locked during operation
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
                  <TableHead className="min-w-0">Backup Name</TableHead>
                  <TableHead className="w-40">Created</TableHead>
                  <TableHead className="w-24">Size</TableHead>
                  <TableHead className="w-20">Files</TableHead>
                  <TableHead className="w-20">Status</TableHead>
                  <TableHead className="w-32">Actions</TableHead>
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
      <div className="lg:hidden space-y-4 bg-card">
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

      <CreateBorgBackupDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onConfirm={handleCreateBackup}
      />
    </>
  )
}
