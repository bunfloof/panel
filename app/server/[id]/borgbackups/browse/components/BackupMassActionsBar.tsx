'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useBackupSelectionStore } from '@/stores/backupSelectionStore'
import { selectiveRestore } from '@/api/borg'
import { Transition } from '@headlessui/react'
import { toast } from 'sonner'
import { RotateCcw } from 'lucide-react'

interface BackupMassActionsBarProps {
  backupName: string
  onActionComplete?: () => void
}

export default function BackupMassActionsBar({
  backupName,
  onActionComplete,
}: BackupMassActionsBarProps) {
  const [showConfirmRestore, setShowConfirmRestore] = useState(false)
  const [overwriteExisting, setOverwriteExisting] = useState(false)
  const [loading, setLoading] = useState(false)

  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const serverId = server?.uuid as string

  const { selectedItems, clearSelection } = useBackupSelectionStore()

  // Don't show if no items are selected
  if (selectedItems.length === 0) {
    return null
  }

  const handleRestore = async () => {
    if (!user?.token || !serverId || selectedItems.length === 0) return

    setShowConfirmRestore(false)
    setLoading(true)

    try {
      const response = await selectiveRestore(
        serverId,
        backupName,
        {
          paths: selectedItems,
          overwrite_existing: overwriteExisting,
        },
        user.token
      )

      if (response.success) {
        toast.success(
          `Selective restore initiated for ${response.data.paths_count} items`
        )
        clearSelection()
        onActionComplete?.()
      } else {
        toast.error(response.error || 'Failed to start selective restore')
      }
    } catch (error: unknown) {
      console.error('Failed to restore selected items:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to start selective restore'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Loading overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="rounded-lg text-center">
            <Spinner size="lg" className="mx-auto mb-4 text-neutral-300" />
            <p className="text-neutral-300">Starting selective restore...</p>
          </div>
        </div>
      )}

      {/* Restore confirmation dialog */}
      <Dialog open={showConfirmRestore} onOpenChange={setShowConfirmRestore}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Selective Restore</DialogTitle>
            <DialogDescription>
              Are you sure you want to restore{' '}
              <span className="font-semibold text-gray-900">
                {selectedItems.length}{' '}
                {selectedItems.length === 1 ? 'item' : 'items'}
              </span>{' '}
              from this backup? This will restore the selected files/directories
              to your server.
            </DialogDescription>
          </DialogHeader>

          {/* Options */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="overwrite-existing"
                checked={overwriteExisting}
                onCheckedChange={setOverwriteExisting}
              />
              <Label htmlFor="overwrite-existing" className="text-sm">
                Overwrite existing files
              </Label>
            </div>
          </div>

          {/* Show selected items (limited to first 10 for space) */}
          <div className="max-h-32 overflow-y-auto">
            <p className="text-sm font-medium mb-2">Selected items:</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              {selectedItems.slice(0, 10).map((item) => (
                <li key={item} className="truncate">
                  {item}
                </li>
              ))}
              {selectedItems.length > 10 && (
                <li className="text-muted-foreground">
                  and {selectedItems.length - 10} more...
                </li>
              )}
            </ul>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowConfirmRestore(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleRestore}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating action bar */}
      <div className="pointer-events-none fixed bottom-0 flex justify-center w-full z-40">
        <Transition
          show={selectedItems.length > 0}
          enter="transition ease-out duration-200"
          enterFrom="opacity-0 translate-y-4"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-4"
        >
          <div className="pointer-events-auto mb-6">
            <div className="flex items-center space-x-3 bg-black/80 backdrop-blur-sm rounded-lg p-4 shadow-lg">
              <span className="text-white text-sm">
                {selectedItems.length} selected
              </span>

              <Button
                onClick={() => setShowConfirmRestore(true)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Restore Selected
              </Button>

              <Button variant="secondary" onClick={clearSelection}>
                Clear
              </Button>
            </div>
          </div>
        </Transition>
      </div>
    </>
  )
}
