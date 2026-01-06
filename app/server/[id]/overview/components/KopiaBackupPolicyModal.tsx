'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { getPolicy, updatePolicy, KopiaPolicy } from '@/api/kopia'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, AlertCircle, Clock, Archive, FileX } from 'lucide-react'
import { toast } from 'sonner'

interface KopiaBackupPolicyModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPolicyUpdated?: () => void
}

// Format interval seconds to human readable
function formatIntervalSeconds(seconds: number): string {
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} minutes`
  } else if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600)
    return `${hours} hour${hours !== 1 ? 's' : ''}`
  } else {
    const days = Math.floor(seconds / 86400)
    return `${days} day${days !== 1 ? 's' : ''}`
  }
}

export function KopiaBackupPolicyModal({
  open,
  onOpenChange,
  onPolicyUpdated,
}: KopiaBackupPolicyModalProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [policy, setPolicy] = useState<KopiaPolicy | null>(null)

  // Form state
  const [scheduleEnabled, setScheduleEnabled] = useState(false)
  const [intervalSeconds, setIntervalSeconds] = useState(86400)
  const [keepLatestInput, setKeepLatestInput] = useState('30')
  const [ignorePatterns, setIgnorePatterns] = useState('')

  const loadPolicy = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      const data = await getPolicy(server.uuid, user.token)
      setPolicy(data)

      // Populate form
      setScheduleEnabled(data.snapshot_interval_seconds > 0)
      setIntervalSeconds(data.snapshot_interval_seconds || 86400)
      setKeepLatestInput(String(data.keep_latest))
      setIgnorePatterns(data.ignore_patterns?.join('\n') || '')
    } catch (error) {
      console.error('Failed to load policy:', error)
      toast.error('Failed to load backup policy')
    } finally {
      setIsLoading(false)
    }
  }, [server?.uuid, user?.token])

  useEffect(() => {
    if (open) {
      loadPolicy()
    }
  }, [open, loadPolicy])

  // Calculate max keep_latest based on pinned backups
  const pinnedCount = policy?.pinned_count ?? 0
  const maxKeepLatest = 30 - pinnedCount

  const handleSave = async () => {
    if (!server?.uuid || !user?.token) return

    // Validation
    if (scheduleEnabled && intervalSeconds < 3600) {
      toast.error('Minimum interval is 3600 seconds (1 hour)')
      return
    }

    const keepLatest = parseInt(keepLatestInput)
    if (isNaN(keepLatest) || keepLatest < 1 || keepLatest > maxKeepLatest) {
      toast.error(
        `Keep latest must be between 1 and ${maxKeepLatest}${
          pinnedCount > 0
            ? ` (30 minus ${pinnedCount} pinned backup${
                pinnedCount !== 1 ? 's' : ''
              })`
            : ''
        }`
      )
      return
    }

    setIsSaving(true)
    try {
      const patterns = ignorePatterns
        .split('\n')
        .map((p) => p.trim())
        .filter((p) => p.length > 0)

      await updatePolicy(
        server.uuid,
        {
          snapshot_interval_seconds: scheduleEnabled ? intervalSeconds : 0,
          keep_latest: keepLatest,
          ignore_patterns: patterns,
        },
        user.token
      )

      toast.success('Backup policy updated')
      onPolicyUpdated?.()
      onOpenChange(false)
    } catch (error) {
      console.error('Failed to update policy:', error)
      toast.error('Failed to update backup policy')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Backup Schedule & Policy
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Automatic Schedule Toggle */}
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border border-border">
              <div className="space-y-0.5">
                <Label className="text-base">Automatic Backups</Label>
                <p className="text-sm text-muted-foreground">
                  Enable scheduled automatic backups
                </p>
              </div>
              <Switch
                checked={scheduleEnabled}
                onCheckedChange={setScheduleEnabled}
                className="data-[state=unchecked]:bg-gray-300 dark:data-[state=unchecked]:bg-gray-600"
              />
            </div>

            {/* Interval Setting */}
            {scheduleEnabled && (
              <div className="space-y-2">
                <Label htmlFor="interval">Backup Interval (seconds)</Label>
                <Input
                  id="interval"
                  type="number"
                  min={3600}
                  step={3600}
                  value={intervalSeconds}
                  onChange={(e) =>
                    setIntervalSeconds(parseInt(e.target.value) || 3600)
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Minimum: 3600 seconds (1 hour). Current:{' '}
                  <span className="font-medium">
                    {formatIntervalSeconds(intervalSeconds)}
                  </span>
                </p>
              </div>
            )}

            {/* Keep Latest */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Archive className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="keepLatest">Keep Latest Backups</Label>
              </div>
              <Input
                id="keepLatest"
                type="number"
                min={1}
                max={maxKeepLatest}
                value={keepLatestInput}
                onChange={(e) => setKeepLatestInput(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Number of backups to retain (1-{maxKeepLatest}).
                {pinnedCount > 0 && (
                  <span className="text-yellow-600 dark:text-yellow-500">
                    {' '}
                    Max reduced from 30 due to {pinnedCount} pinned backup
                    {pinnedCount !== 1 ? 's' : ''}.
                  </span>
                )}
              </p>
            </div>

            {/* Ignore Patterns */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <FileX className="h-4 w-4 text-muted-foreground" />
                <Label htmlFor="ignorePatterns">Ignore Patterns</Label>
              </div>
              <Textarea
                id="ignorePatterns"
                placeholder="**/node_modules/**&#10;**/vendor/**&#10;*.log"
                value={ignorePatterns}
                onChange={(e) => setIgnorePatterns(e.target.value)}
                className="font-mono text-sm h-24"
              />
              <p className="text-xs text-muted-foreground">
                One pattern per line. Use glob patterns to exclude
                files/folders.
              </p>
            </div>

            {/* Warning for disabled schedule */}
            {!scheduleEnabled && policy?.snapshot_interval_seconds === 0 && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Automatic backups are disabled. Enable scheduling to protect
                  your data automatically.
                </AlertDescription>
              </Alert>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isLoading || isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Policy'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
