'use client'

import { useState } from 'react'
import { TrashIcon } from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { deleteServerAllocation } from '@/api/server/network'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface DeleteAllocationButtonProps {
  allocationId: number
  onDeleted: () => void
}

export function DeleteAllocationButton({ allocationId, onDeleted }: DeleteAllocationButtonProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const { server } = useServerStore()

  const handleDelete = async () => {
    if (!server) return

    setIsDeleting(true)
    try {
      await deleteServerAllocation(server.uuid, allocationId)
      toast.success('Allocation deleted successfully')
      onDeleted()
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete allocation')
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setShowDeleteDialog(true)}
      >
        <TrashIcon className="h-4 w-4 mr-2" />
        Delete
      </Button>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Allocation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this allocation from your server? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
} 