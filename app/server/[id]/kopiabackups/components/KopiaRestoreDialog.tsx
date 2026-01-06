'use client'

import { useState, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { restoreBackup, KopiaSnapshot } from '@/api/kopia'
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
  Loader2,
  RotateCcw,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Square,
  Settings,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDate } from './utils'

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

  // Advanced options
  const [objectId, setObjectId] = useState(initialObjectId || '')
  const [targetPath, setTargetPath] = useState('')
  const [targetServerUuid, setTargetServerUuid] = useState('')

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
        toast.success('Restore started successfully')
        onRestored?.()
        onOpenChange(false)
        // Reset form
        setObjectId('')
        setTargetPath('')
        setTargetServerUuid('')
        setShowAdvanced(false)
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

  return (
    <Dialog open={open && !!snapshot} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            Restore Backup
          </DialogTitle>
          <DialogDescription>
            {snapshot
              ? `Restore from backup created on ${formatDate(
                  snapshot.start_time
                )}`
              : 'Restore backup'}
          </DialogDescription>
        </DialogHeader>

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
              This will overwrite your current server data. Make sure you have a
              recent backup if needed.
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
                  Restore a specific file/directory from the browse endpoint.
                  Leave empty to restore the full snapshot.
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
                  "plugins/MyPlugin"). Leave empty to restore to server root.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="targetServerUuid">Target Server UUID</Label>
                <Input
                  id="targetServerUuid"
                  placeholder="89072ecc-4fd4-4e97-aff9-a44111ee1b68"
                  value={targetServerUuid}
                  onChange={(e) => setTargetServerUuid(e.target.value)}
                  className="font-mono text-sm placeholder:text-muted-foreground/50"
                />
                <p className="text-xs text-muted-foreground">
                  Restore to a different server you own. Leave empty to restore
                  to the current server.
                </p>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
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
      </DialogContent>
    </Dialog>
  )
}
