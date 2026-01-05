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
import { Spinner } from '@/components/ui/spinner'

interface CreateCustomAllocationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dedicatedIp: string
  onSubmit: (port: number) => Promise<void>
}

export function CreateCustomAllocationDialog({
  open,
  onOpenChange,
  dedicatedIp,
  onSubmit,
}: CreateCustomAllocationDialogProps) {
  const [port, setPort] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    setError(null)

    // Validate port
    const portNum = parseInt(port, 10)
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setError('Please enter a valid port number (1-65535)')
      return
    }

    setIsSubmitting(true)

    try {
      await onSubmit(portNum)
      // Reset form on success
      setPort('')
      onOpenChange(false)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to create allocation'
      setError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!isSubmitting) {
      onOpenChange(newOpen)
      // Reset form when closing
      if (!newOpen) {
        setPort('')
        setError(null)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Custom Allocation</DialogTitle>
          <DialogDescription>
            Create a custom port allocation on your dedicated IP: {dedicatedIp}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="port">Port Number</Label>
            <Input
              id="port"
              type="number"
              placeholder="Enter port number (e.g., 25570)"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              min="1"
              max="65535"
              disabled={isSubmitting}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSubmit()
                }
              }}
            />
            <p className="text-xs text-muted-foreground">
              Enter a port number between 1024 and 65535
            </p>
          </div>

          {error && (
            <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !port}>
            {isSubmitting ? (
              <>
                <Spinner size="sm" className="mr-2" />
                Creating...
              </>
            ) : (
              'Create Allocation'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
