'use client'

import { useState } from 'react'
import { Subuser } from '@/api/server/users/getServerSubusers'
import { deleteSubuser } from '@/api/server/users'
import { useServerStore } from '@/stores/serverStore'
import { useSubusersStore } from '@/stores/subusersStore'
import { toast } from 'sonner'
import { Trash } from 'lucide-react'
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

interface RemoveSubuserButtonProps {
  subuser: Subuser
}

export function RemoveSubuserButton({ subuser }: RemoveSubuserButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const { server } = useServerStore()
  const { removeSubuser } = useSubusersStore()

  const handleDelete = async () => {
    if (!server) return

    setIsDeleting(true)
    try {
      await deleteSubuser(server.uuid, subuser.uuid)
      toast.success('User removed successfully')
      removeSubuser(subuser.uuid)
    } catch (error) {
      console.error('Failed to delete subuser:', error)
      toast.error('Failed to remove user')
    } finally {
      setIsDeleting(false)
      setIsDialogOpen(false)
    }
  }

  return (
    <>
      <Button variant="ghost" size="icon" onClick={() => setIsDialogOpen(true)}>
        <Trash className="h-4 w-4 text-destructive" />
      </Button>

      <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this user from your server? Their
              access will be revoked immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Removing...' : 'Remove User'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
