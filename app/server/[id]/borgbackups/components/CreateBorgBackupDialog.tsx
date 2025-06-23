'use client'

import { useState } from 'react'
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
import { useServerStore } from '@/stores/serverStore'

interface CreateBorgBackupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (customName?: string) => void
}

export function CreateBorgBackupDialog({
  open,
  onOpenChange,
  onConfirm,
}: CreateBorgBackupDialogProps) {
  const { server } = useServerStore()
  const [customName, setCustomName] = useState('')
  const [error, setError] = useState('')

  // Pure validation function (no side effects)
  const getValidationError = (name: string) => {
    if (!name) {
      return ''
    }

    // Check length
    if (name.length > 50) {
      return 'Maximum 50 characters allowed'
    }

    // Check for allowed characters only (letters, numbers, spaces, hyphens, underscores)
    const allowedPattern = /^[a-zA-Z0-9\s_-]*$/
    if (!allowedPattern.test(name)) {
      return 'Only letters, numbers, spaces, hyphens, and underscores are allowed'
    }

    return ''
  }

  const handleInputChange = (value: string) => {
    setCustomName(value)
    setError(getValidationError(value))
  }

  const handleConfirm = () => {
    const validationError = getValidationError(customName)
    if (!validationError) {
      onConfirm(customName || undefined)
      setCustomName('')
      setError('')
    }
  }

  const handleCancel = () => {
    setCustomName('')
    setError('')
    onOpenChange(false)
  }

  const isValid = !error

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Borg Backup</DialogTitle>
          <DialogDescription>
            This will create a new borg backup for server “{server?.name}”. The
            backup process will run in the background and you can monitor its
            progress in the console below.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="custom-name">
              Custom Backup Name{' '}
              <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="custom-name"
              placeholder="Enter a custom name for this backup"
              value={customName}
              onChange={(e) => handleInputChange(e.target.value)}
              className={
                error ? 'border-red-500 focus-visible:ring-red-500' : ''
              }
              maxLength={50}
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!isValid}>
            Create Backup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
