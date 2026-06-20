'use client'

import { useState, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { restoreBackup, KopiaSnapshot } from '@/api/kopia'
import getAccessibleServers from '@/api/v1/client/getAccessibleServers'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Loader2,
  RotateCcw,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Square,
  Settings,
  Server,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { formatDate } from './utils'

interface AccessibleServer {
  uuid: string
  name: string
  identifier: string
}

interface KopiaRestoreDialogProps {
  snapshot: KopiaSnapshot | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onRestored?: () => void
  /** Pre-fill the object ID for restoring specific files/directories from browse */
  initialObjectId?: string
}

export function KopiaRestoreDialog({
  snapshot,
  open,
  onOpenChange,
  onRestored,
  initialObjectId,
}: KopiaRestoreDialogProps) {
  const { server, status } = useServerStore()
  const { data: user } = useUserStore()
  const { sendPowerAction } = useWebSocketStore()

  const [isLoading, setIsLoading] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(!!initialObjectId)
  const [restoredToTarget, setRestoredToTarget] = useState<{
    uuid: string
    name: string
  } | null>(null)

  // Advanced options
  const [objectId, setObjectId] = useState(initialObjectId || '')
  const [targetPath, setTargetPath] = useState('')
  const [targetServerUuid, setTargetServerUuid] = useState('')

  // Accessible servers for target server selection
  const [accessibleServers, setAccessibleServers] = useState<
    AccessibleServer[]
  >([])
  const [isLoadingServers, setIsLoadingServers] = useState(false)

  // Fetch accessible servers when dialog opens
  useEffect(() => {
    if (open && user?.token && accessibleServers.length === 0) {
      setIsLoadingServers(true)
      getAccessibleServers(user.token)
        .then((response) => {
          const servers = response.data.map((s) => ({
            uuid: s.attributes.uuid,
            name: s.attributes.name,
            identifier: s.attributes.identifier,
          }))
          setAccessibleServers(servers)
        })
        .catch((error) => {
          console.error('Failed to fetch accessible servers:', error)
        })
        .finally(() => {
          setIsLoadingServers(false)
        })
    }
  }, [open, user?.token, accessibleServers.length])

  // Sync initialObjectId when it changes (e.g., when opening from browse)
  useEffect(() => {
    if (initialObjectId) {
      setObjectId(initialObjectId)
      setShowAdvanced(true)
    } else {
      setObjectId('')
      setShowAdvanced(false)
    }
  }, [initialObjectId])

  const handleRestore = async () => {
    if (!server?.uuid || !user?.token || !snapshot) return

    setIsLoading(true)
    try {
      const options: {
        object_id?: string
        target_path?: string
        target_server_uuid?: string
      } = {}

      if (objectId.trim()) {
        options.object_id = objectId.trim()
      }
      if (targetPath.trim()) {
        options.target_path = targetPath.trim()
      }
      if (targetServerUuid.trim()) {
        options.target_server_uuid = targetServerUuid.trim()
      }

      const response = await restoreBackup(
        server.uuid,
        snapshot.id,
        user.token,
        Object.keys(options).length > 0 ? options : undefined
      )

      if (response.success) {
        onRestored?.()

        if (targetServerUuid.trim() && targetServerUuid !== server?.uuid) {
          const targetServer = accessibleServers.find(
            (s) => s.uuid === targetServerUuid
          )
          setRestoredToTarget({
            uuid: targetServerUuid.trim(),
            name: targetServer?.name || 'Target Server',
          })
          toast.success('Restore started on target server')
        } else {
          toast.success('Restore started successfully')
          onOpenChange(false)
          setObjectId('')
          setTargetPath('')
          setTargetServerUuid('')
          setShowAdvanced(false)
        }
      } else {
        toast.error(response.message || 'Failed to start restore')
      }
    } catch (error: unknown) {
      console.error('Failed to restore:', error)
      const message =
        error instanceof Error ? error.message : 'Failed to restore backup'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleStopServer = () => {
    sendPowerAction('stop')
    toast.info('Server stop command sent')
  }

  const handleClose = (value: boolean) => {
    if (!value) {
      setRestoredToTarget(null)
      setObjectId(initialObjectId || '')
      setTargetPath('')
      setTargetServerUuid('')
      setShowAdvanced(!!initialObjectId)
    }
    onOpenChange(value)
  }

  const targetShortUuid = restoredToTarget?.uuid.substring(0, 8)

  return (
    <Dialog open={open && !!snapshot} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {restoredToTarget ? (
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            ) : (
              <RotateCcw className="h-5 w-5" />
            )}
            {restoredToTarget ? 'Restore Started' : 'Restore Backup'}
          </DialogTitle>
          {!restoredToTarget && (
            <DialogDescription>
              {snapshot
                ? `Restore from backup created on ${formatDate(
                    snapshot.start_time
                  )}`
                : 'Restore backup'}
            </DialogDescription>
          )}
        </DialogHeader>

        {restoredToTarget ? (
          <div className="space-y-4">
            <Alert className="border-green-500/50 bg-green-500/10">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <AlertDescription className="space-y-3">
                <p>
                  The restore is now running on{' '}
                  <strong>{restoredToTarget.name}</strong>. You can track its
                  progress on that server's backup page.
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/server/${targetShortUuid}/berobackups`}
                    onClick={() => handleClose(false)}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    View progress on {restoredToTarget.name}
                  </Link>
                </Button>
              </AlertDescription>
            </Alert>

            <DialogFooter>
              <Button variant="outline" onClick={() => handleClose(false)}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {/* Server Running Warning */}
              {status && status !== 'offline' && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="space-y-2">
                    <p>
                      Your server is currently <strong>{status}</strong>. It's
                      recommended to stop the server before restoring to prevent
                      data corruption.
                    </p>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={handleStopServer}
                      disabled={
                        status === 'stopping' || server?.isNodeUnderMaintenance
                      }
                    >
                      <Square className="h-4 w-4 mr-2" />
                      Stop Server
                    </Button>
                    <p className="text-xs">
                      Do not start the server until the restore completes.
                    </p>
                  </AlertDescription>
                </Alert>
              )}

              {/* Backup Info */}
              <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span>Snapshot ID</span>
                  <span className="font-mono text-xs">{snapshot?.id}</span>
                </div>
                {snapshot?.description && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Description</span>
                    <span>{snapshot.description}</span>
                  </div>
                )}
              </div>

              {/* Restore Warning */}
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  This will not delete any files. This will overwrite your
                  current server data. YOU PROBBALY WANT TO DELETE ALL YOUR
                  FILES FIRST BEFORE CLICKING ON RESTORE!!!
                </AlertDescription>
              </Alert>

              {/* Advanced Options */}
              <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
                <CollapsibleTrigger className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                  {showAdvanced ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                  <Settings className="h-4 w-4" />
                  Advanced Options
                </CollapsibleTrigger>

                <CollapsibleContent className="space-y-4 mt-4 pl-6 border-l-2">
                  <div className="space-y-2">
                    <Label htmlFor="objectId">Object ID</Label>
                    <Input
                      id="objectId"
                      placeholder="k678565b12a66370b0da9ae310da1a199"
                      value={objectId}
                      onChange={(e) => setObjectId(e.target.value)}
                      className="font-mono text-sm placeholder:text-muted-foreground/50"
                    />
                    <p className="text-xs text-muted-foreground">
                      Restore a specific file/directory from the browse
                      endpoint. Leave empty to restore the full snapshot.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="targetPath">Target Path</Label>
                    <Input
                      id="targetPath"
                      placeholder="plugins/MyPlugin"
                      value={targetPath}
                      onChange={(e) => setTargetPath(e.target.value)}
                      className="placeholder:text-muted-foreground/50"
                    />
                    <p className="text-xs text-muted-foreground">
                      Relative path within the server (e.g., "config",
                      "plugins/MyPlugin"). Leave empty to restore to server
                      root.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="targetServerUuid">Target Server</Label>
                    <Select
                      value={
                        accessibleServers.find(
                          (s) => s.uuid === targetServerUuid
                        )
                          ? targetServerUuid
                          : ''
                      }
                      onValueChange={(value) => setTargetServerUuid(value)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a server (optional)">
                          {isLoadingServers ? (
                            <span className="flex items-center gap-2 text-muted-foreground">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Loading servers...
                            </span>
                          ) : targetServerUuid &&
                            accessibleServers.find(
                              (s) => s.uuid === targetServerUuid
                            ) ? (
                            <span className="flex items-center gap-2">
                              <Server className="h-3 w-3" />
                              {
                                accessibleServers.find(
                                  (s) => s.uuid === targetServerUuid
                                )?.name
                              }
                            </span>
                          ) : (
                            <span className="text-muted-foreground">
                              Select a server (optional)
                            </span>
                          )}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {accessibleServers
                          .filter((s) => s.uuid !== server?.uuid)
                          .map((s) => (
                            <SelectItem key={s.uuid} value={s.uuid}>
                              <span className="flex items-center gap-2">
                                <Server className="h-3 w-3" />
                                <span>{s.name}</span>
                                <span className="text-xs text-muted-foreground font-mono">
                                  ({s.identifier})
                                </span>
                              </span>
                            </SelectItem>
                          ))}
                        {accessibleServers.filter(
                          (s) => s.uuid !== server?.uuid
                        ).length === 0 &&
                          !isLoadingServers && (
                            <div className="px-2 py-1.5 text-sm text-muted-foreground">
                              No other servers available
                            </div>
                          )}
                      </SelectContent>
                    </Select>
                    <Input
                      id="targetServerUuid"
                      placeholder="Or enter UUID manually..."
                      value={targetServerUuid}
                      onChange={(e) => setTargetServerUuid(e.target.value)}
                      className="font-mono text-sm placeholder:text-muted-foreground/50"
                    />
                    <p className="text-xs text-muted-foreground">
                      Restore to a different server you own. Leave empty to
                      restore to the current server.
                    </p>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => handleClose(false)}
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
                  <>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Restore Backup
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
