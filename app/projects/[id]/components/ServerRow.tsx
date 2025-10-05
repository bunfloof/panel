import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Server,
  HardDrive,
  MemoryStick as Memory,
  Cpu,
  Network,
  Edit,
  Trash2,
} from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { formatBytes } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { useUserStore } from '@/stores/userStore'
import deleteServerApi from '@/api/v1/application/deleteServer'

type ServerResourcesProps = {
  status: 'running' | 'starting' | 'offline' | null
  isSuspended: boolean
  cpuUsagePercent: number
  memoryUsageInBytes: number
  diskUsageInBytes: number
}

type ServerProps = {
  id: string
  internalId: number
  uuid: string
  externalId: string
  name: string
  description?: string
  allocations: {
    ip: string
    port: number
    alias?: string
    isDefault: boolean
  }[]
  limits: {
    memory: number
    disk: number
    cpu: number
  }
  status?: string
  isTransferring?: boolean
  isInstalling?: boolean
  isSuspended?: boolean
  resources?: ServerResourcesProps
}

type ServerRowProps = {
  server: ServerProps
  projectId: string
  editMode?: boolean
  className?: string
  onServerDeleted?: (serverId: number) => void
}

export default function ServerRow({
  server,
  projectId,
  editMode = false,
  className = '',
  onServerDeleted,
}: ServerRowProps) {
  const router = useRouter()
  const { data: user } = useUserStore()
  const [isSuspended, setIsSuspended] = useState(
    server.isSuspended || server.status === 'suspended'
  )
  const [stats, setStats] = useState<ServerResourcesProps | null>(
    server.resources || null
  )
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [confirmServerName, setConfirmServerName] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    setIsSuspended(server.isSuspended || server.status === 'suspended')
    setStats(server.resources || null)
  }, [server.isSuspended, server.status, server.resources])

  // Alarm state calculations
  const alarms = {
    cpu: false,
    memory: false,
    disk: false,
  }

  if (stats) {
    alarms.cpu =
      server.limits.cpu === 0
        ? false
        : stats.cpuUsagePercent >= server.limits.cpu * 0.9
    alarms.memory =
      server.limits.memory > 0 &&
      stats.memoryUsageInBytes / (server.limits.memory * 1024 * 1024) >= 0.9
    alarms.disk =
      server.limits.disk === 0
        ? false
        : stats.diskUsageInBytes / (server.limits.disk * 1024 * 1024) >= 0.9
  }

  const diskLimit =
    server.limits.disk !== 0
      ? formatBytes(server.limits.disk * 1024 * 1024)
      : 'Unlimited'
  const memoryLimit =
    server.limits.memory !== 0
      ? formatBytes(server.limits.memory * 1024 * 1024)
      : 'Unlimited'
  const cpuLimit =
    server.limits.cpu !== 0 ? `${server.limits.cpu} %` : 'Unlimited'

  // Determine server status class for the status bar
  const getStatusBarClass = () => {
    if (isSuspended || (!stats?.status && !server.isInstalling))
      return 'bg-red-500'
    if (stats?.status === 'running') return 'bg-green-500'
    if (stats?.status === 'starting' || server.isInstalling)
      return 'bg-yellow-500'
    return 'bg-red-500'
  }

  const getDefaultAllocation = () => {
    const defaultAlloc = server.allocations.find((alloc) => alloc.isDefault)
    if (!defaultAlloc) return null
    return `${defaultAlloc.alias || defaultAlloc.ip}:${defaultAlloc.port}`
  }

  const defaultAllocation = getDefaultAllocation()

  const handleEditClick = () => {
    router.push(`/projects/${projectId}/editserver/${server.internalId}`)
  }

  const handleDeleteClick = () => {
    setShowDeleteDialog(true)
  }

  const handleDeleteConfirm = async () => {
    if (!user?.token) {
      toast.error('User authentication required')
      return
    }

    if (confirmServerName !== server.name) {
      toast.error('Server name does not match')
      return
    }

    setIsDeleting(true)
    try {
      await deleteServerApi(user.token, {
        server_id: server.internalId,
        server_name: server.name,
      })
      toast.success('Server deleted successfully')
      setShowDeleteDialog(false)
      if (onServerDeleted) {
        onServerDeleted(server.internalId)
      }
    } catch (error: unknown) {
      console.error('Delete server error:', error)
      // Handle different error response structures
      let errorMessage = 'Failed to delete server'

      if (error && typeof error === 'object') {
        const errorObj = error as {
          response?: {
            data?: {
              error?: string
              message?: string
            }
          }
          message?: string
        }

        errorMessage =
          errorObj.response?.data?.error ||
          errorObj.response?.data?.message ||
          errorObj.message ||
          'Failed to delete server'
      }

      toast.error(errorMessage)
    } finally {
      setIsDeleting(false)
    }
  }

  const deleteDisabled = isDeleting || confirmServerName !== server.name

  // Check if this is a subserver (can be deleted)
  const isSubserver = server.externalId && server.externalId.includes('sub')

  return (
    <div className={`relative ${className}`}>
      <Link
        href={editMode ? '#' : `/server/${server.id}/console`}
        onClick={
          editMode
            ? (e) => {
                e.preventDefault()
                handleEditClick()
              }
            : undefined
        }
        className="relative grid grid-cols-12 gap-4 rounded-lg border bg-primary-foreground p-4 transition-all hover:bg-accent block"
      >
        {/* Status indicator bar */}
        <div
          className={`absolute right-0 z-20 m-1 h-[calc(100%-0.5rem)] w-2 rounded-full opacity-50 transition-all duration-150 ${getStatusBarClass()} hover:opacity-75`}
        />

        {/* Server info */}
        <div className="col-span-12 flex items-center sm:col-span-5 lg:col-span-5">
          <div className="mr-4">
            <Server size={20} />
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <p className="break-words text-lg">{server.name}</p>
            {server.description && (
              <p className="truncate text-sm text-muted-foreground">
                {server.description}
              </p>
            )}
          </div>
        </div>

        {/* Allocation info - hidden on mobile */}
        <div className="hidden flex-1 lg:col-span-3 lg:block">
          <div className="flex justify-center">
            <Network size={16} />
            <p className="ml-2 text-sm text-muted-foreground">
              {defaultAllocation || 'No allocation'}
            </p>
          </div>
        </div>

        {/* Stats section */}
        <div className="hidden items-baseline justify-center sm:col-span-7 sm:flex lg:col-span-4">
          {!stats || isSuspended ? (
            isSuspended ? (
              <div className="flex-1 text-center">
                <span className="rounded bg-red-500 px-2 py-1 text-xs text-red-100">
                  {server.status === 'suspended'
                    ? 'Suspended'
                    : 'Connection Error'}
                </span>
              </div>
            ) : server.isTransferring || server.isInstalling ? (
              <div className="flex-1 text-center">
                <span className="rounded bg-secondary px-2 py-1 text-xs">
                  {server.isTransferring
                    ? 'Transferring'
                    : server.isInstalling
                    ? 'Installing'
                    : server.status === 'restoring_backup'
                    ? 'Restoring Backup'
                    : 'Unavailable'}
                </span>
              </div>
            ) : (
              <div className="flex justify-center">
                <Spinner size="sm" />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading stats...
                </span>
              </div>
            )
          ) : (
            <>
              {/* CPU */}
              <div className="ml-4 flex-1 hidden sm:block">
                <div className="flex justify-center">
                  <Cpu size={16} className={alarms.cpu ? 'text-red-400' : ''} />
                  <p
                    className={`ml-2 text-sm ${
                      alarms.cpu ? 'text-red-400' : 'text-muted-foreground'
                    }`}
                  >
                    {stats.cpuUsagePercent.toFixed(2)} %
                  </p>
                </div>
                <p className="mt-1 text-center text-xs ">of {cpuLimit}</p>
              </div>

              {/* Memory */}
              <div className="ml-4 flex-1 hidden sm:block">
                <div className="flex justify-center">
                  <Memory
                    size={16}
                    className={alarms.memory ? 'text-red-400' : ''}
                  />
                  <p
                    className={`ml-2 text-sm ${
                      alarms.memory ? 'text-red-400' : 'text-muted-foreground'
                    }`}
                  >
                    {formatBytes(stats.memoryUsageInBytes)}
                  </p>
                </div>
                <p className="mt-1 text-center text-xs">of {memoryLimit}</p>
              </div>

              {/* Disk */}
              <div className="ml-4 flex-1 hidden sm:block">
                <div className="flex justify-center">
                  <HardDrive
                    size={16}
                    className={alarms.disk ? 'text-red-400' : ''}
                  />
                  <p
                    className={`ml-2 text-sm ${
                      alarms.disk ? 'text-red-400' : 'text-muted-foreground'
                    }`}
                  >
                    {formatBytes(stats.diskUsageInBytes)}
                  </p>
                </div>
                <p className="mt-1 text-center text-xs ">of {diskLimit}</p>
              </div>
            </>
          )}
        </div>
      </Link>

      {/* Edit overlay - appears when in edit mode */}
      {editMode && (
        <div className="absolute inset-0 rounded-lg bg-white/80 dark:bg-white/10 flex items-center justify-center z-30">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={handleEditClick}
              className="flex items-center gap-2 bg-background shadow-lg"
            >
              <Edit className="h-4 w-4" />
              <span className="font-medium">Edit Server</span>
            </Button>
            {isSubserver && (
              <Button
                variant="destructive"
                onClick={handleDeleteClick}
                className="flex items-center gap-2 shadow-lg"
              >
                <Trash2 className="h-4 w-4" />
                <span className="font-medium">Delete Server</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog - only render if it's a subserver */}
      {isSubserver && (
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm server deletion</DialogTitle>
              <DialogDescription>
                Deleting a server is a permanent action, it cannot be undone.
                This will permanently delete the <strong>{server.name}</strong>{' '}
                server and remove all associated data.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4">
              <Label htmlFor="confirm_name">Confirm Server Name</Label>
              <Input
                id="confirm_name"
                value={confirmServerName}
                onChange={(e) => setConfirmServerName(e.target.value)}
                placeholder="Enter the server name to confirm"
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Enter the server name to confirm deletion.
              </p>
            </div>

            <DialogFooter className="mt-4">
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteConfirm}
                disabled={deleteDisabled}
              >
                {isDeleting ? 'Deleting...' : 'Delete Server'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
