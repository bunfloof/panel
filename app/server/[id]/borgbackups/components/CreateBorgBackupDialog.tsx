'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useServerStore } from '@/stores/serverStore'

interface CreateBorgBackupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function CreateBorgBackupDialog({
  open,
  onOpenChange,
  onConfirm,
}: CreateBorgBackupDialogProps) {
  const { server } = useServerStore()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Borg Backup</DialogTitle>
          <DialogDescription>
            This will create a new borg backup for server "{server?.name}". The
            backup process will run in the background and you can monitor its
            progress in the console below.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <h4 className="font-medium text-sm">What will be backed up:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li>• All server files and directories</li>
              <li>• Configuration files</li>
              <li>• World data (if applicable)</li>
              <li>• Plugin/mod data</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Create Backup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
