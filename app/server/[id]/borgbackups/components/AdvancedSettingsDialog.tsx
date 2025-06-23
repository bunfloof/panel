'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useBorgTerminalStore } from '@/stores/borgTerminalStore'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { AlertTriangle, Trash2, ShieldAlert, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { breakRepositoryLock } from '@/api/borg'

interface AdvancedSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRefresh?: () => void
}

export function AdvancedSettingsDialog({
  open,
  onOpenChange,
  onRefresh,
}: AdvancedSettingsDialogProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const { clearConsoleOutput } = useBorgTerminalStore()
  const [confirmationText, setConfirmationText] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleClearLogs = () => {
    try {
      clearConsoleOutput()
      toast.success('Console logs cleared successfully')
      onOpenChange(false)
    } catch (error) {
      console.error('Error clearing logs:', error)
      toast.error('Failed to clear logs')
    }
  }

  const handleBreakLock = async () => {
    if (!user?.token || !server?.uuid) return

    if (confirmationText !== 'I understand') {
      toast.error(
        'Please type "I understand" to confirm this dangerous operation'
      )
      return
    }

    setIsLoading(true)
    try {
      const response = await breakRepositoryLock(server.uuid, user.token)

      if (response.success) {
        toast.success('Repository lock broken successfully')
        setConfirmationText('')
        onOpenChange(false)
        onRefresh?.()
      } else {
        toast.error(response.error || 'Failed to break repository lock')
      }
    } catch (error: unknown) {
      console.error('Error breaking repository lock:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to break repository lock'
      toast.error(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      setConfirmationText('')
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Advanced Settings</DialogTitle>
          <DialogDescription>
            Manage advanced backup repository settings and maintenance
            operations.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Clear Logs Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              <h3 className="text-sm font-medium">Clear Console Logs</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Clear all console output from the Borg terminal and remove saved
              logs from browser storage.
            </p>
            <Button
              variant="outline"
              onClick={handleClearLogs}
              disabled={isLoading}
              className="w-full"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear All Logs
            </Button>
          </div>

          <Separator />

          {/* Break Lock Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-destructive" />
              <h3 className="text-sm font-medium text-destructive">
                Break Repository Lock
              </h3>
            </div>
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-destructive mb-1">
                    Dangerous Operation
                  </p>
                  <p className="text-muted-foreground">
                    This will forcefully break the repository lock. Only use
                    this if you’re certain no backup operations are running and
                    the lock is stale.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmation">
                Type “I understand” to confirm this operation:
              </Label>
              <Input
                id="confirmation"
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                placeholder="I understand"
                disabled={isLoading}
              />
            </div>

            <Button
              variant="destructive"
              onClick={handleBreakLock}
              disabled={confirmationText !== 'I understand' || isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Breaking Lock...
                </>
              ) : (
                <>
                  <ShieldAlert className="h-4 w-4 mr-2" />
                  Break Repository Lock
                </>
              )}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isLoading}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
