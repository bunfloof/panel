'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import reinstallServer from '@/api/server/settings/reinstallServer'
import { httpErrorToHuman } from '@/api/http'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

export default function ReinstallServerBox() {
  const { server } = useServerStore()
  const [isOpen, setIsOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleReinstall = async () => {
    if (!server) return

    setIsSubmitting(true)

    try {
      await reinstallServer(server.uuid)
      toast.success('Your server has begun the reinstallation process')

      // Immediately update server state to show installing
      const serverStore = useServerStore.getState()
      if (serverStore.server) {
        const updatedServer = {
          ...serverStore.server,
          isInstalling: true,
        }
        serverStore.setServer(updatedServer)
      }

      setIsOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-medium">Run Installation Script</h2>

      <div className="bg-primary-foreground p-4 rounded-lg border space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm">
            Running the installation script your server will stop it, and then
            re-run the installation script that initially set it up based on the
            values that you put in the Startup tab.{' '}
            <strong>Some files may be overwritten during this process.</strong>
          </p>
        </div>

        <div className="flex justify-end">
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive">Run Installation Script</Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>Confirm server installation script</DialogTitle>
                <DialogDescription>
                  Your server will be stopped and some files may be deleted or
                  modified during this process. Are you sure you wish to
                  continue?
                </DialogDescription>
              </DialogHeader>

              <DialogFooter className="mt-4">
                <Button
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleReinstall}
                  disabled={isSubmitting}
                >
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Yes, run installation script
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  )
}
