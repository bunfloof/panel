'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { ServerBackup } from '@/api/server/types'
import { createServerBackup } from '@/api/server/backups'

// Helper function to extract error message from API response
const extractErrorMessage = (error: unknown): string => {
  // Check if it's an Axios error with a response
  if (error && typeof error === 'object' && 'response' in error) {
    const axiosError = error as {
      response?: { data?: { errors?: Array<{ detail?: string }> } }
    }
    if (
      axiosError.response?.data?.errors &&
      axiosError.response.data.errors.length > 0
    ) {
      return (
        axiosError.response.data.errors[0].detail || 'Unknown error occurred'
      )
    }
  }

  // Fallback to error message or generic message
  if (error && typeof error === 'object' && 'message' in error) {
    return (
      (error as { message: string }).message || 'Failed to complete operation'
    )
  }

  return 'Failed to complete operation'
}

interface CreateBackupButtonProps {
  serverId: string
  className?: string
  onBackupCreated?: (backup: ServerBackup) => void
}

export function CreateBackupButton({
  serverId,
  className,
  onBackupCreated,
}: CreateBackupButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [name, setName] = useState('')
  const [ignored, setIgnored] = useState('')
  const [isLocked, setIsLocked] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const backup = await createServerBackup(serverId, {
        name: name || undefined,
        ignored: ignored || undefined,
        isLocked,
      })

      toast.success('Backup creation has started')

      // Make sure we call onBackupCreated with the backup
      if (onBackupCreated) {
        onBackupCreated(backup)
      }

      // Reset form
      setName('')
      setIgnored('')
      setIsLocked(false)
    } catch (error) {
      // Extract and display the actual error message
      const errorMessage = extractErrorMessage(error)
      toast.error(`Failed to create backup: ${errorMessage}`)
    } finally {
      setIsLoading(false)
      setIsOpen(false)
    }
  }

  return (
    <>
      <Button className={className} onClick={() => setIsOpen(true)}>
        Create backup
      </Button>

      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!isLoading) setIsOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create server backup</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="backup-name">Backup name</Label>
              <Input
                id="backup-name"
                placeholder="My Backup"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                If provided, the name that should be used to reference this
                backup.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ignored-files">Ignored Files & Directories</Label>
              <textarea
                id="ignored-files"
                placeholder="cache/*"
                className="flex min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={ignored}
                onChange={(e) => setIgnored(e.target.value)}
                rows={6}
              />
              <p className="text-sm text-muted-foreground">
                Enter the files or folders to ignore while generating this
                backup. Leave blank to use the contents of the .pteroignore file
                in the root of the server directory if present. Wildcard
                matching of files and folders is supported in addition to
                negating a rule by prefixing the path with an exclamation point.
              </p>
            </div>

            <div className="bg-neutral-800 border border-neutral-700 shadow-inner p-4 rounded-md">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is-locked"
                  checked={isLocked}
                  onCheckedChange={(checked) => setIsLocked(checked === true)}
                />
                <div className="space-y-1">
                  <Label htmlFor="is-locked">Locked</Label>
                  <p className="text-sm text-muted-foreground">
                    Prevents this backup from being deleted until explicitly
                    unlocked.
                  </p>
                </div>
              </div>
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" type="button" disabled={isLoading}>
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Creating...' : 'Start backup'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
