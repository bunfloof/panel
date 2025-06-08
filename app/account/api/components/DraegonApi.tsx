'use client'

import { useState, useEffect } from 'react'
import { useUserStore } from '@/stores/userStore'
import getDraegonToken, { DraegonToken } from '@/api/account/getDraegonToken'
import rotateDraegonToken from '@/api/account/rotateDraegonToken'
import { httpErrorToHuman } from '@/api/http'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { RotateCcw, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { format } from 'date-fns'

export default function DraegonApi() {
  const { updateUserData } = useUserStore()
  const [tokenData, setTokenData] = useState<DraegonToken | null>(null)
  const [loading, setLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const [isRotating, setIsRotating] = useState(false)

  useEffect(() => {
    loadTokenData()
  }, [])

  const loadTokenData = async () => {
    try {
      setLoading(true)
      const data = await getDraegonToken()
      setTokenData(data)
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setLoading(false)
    }
  }

  const handleRotateToken = async () => {
    setIsRotating(true)

    try {
      const response = await rotateDraegonToken()

      // Update token data state
      setTokenData({
        token: response.token,
        modifiedAt: response.modifiedAt,
      })

      // Update userStore with new token
      updateUserData({ token: response.token })

      toast.success('Token rotated successfully')
      setIsOpen(false)
    } catch (error) {
      console.error(error)
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsRotating(false)
    }
  }

  return (
    <div className="bg-primary-foreground border rounded-lg">
      <div className="p-6 m-0">
        <div>
          <h2 className="text-xl font-semibold">Draegon Token</h2>
          <p className="text-sm text-muted-foreground py-3">
            Manage your Draegon API token for external integrations. The token
            is securely stored and only the last modified date is displayed for
            security.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center py-2">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            <span className="text-sm text-muted-foreground">
              Loading token information...
            </span>
          </div>
        ) : (
          <div className="py-2">
            <p className="text-sm text-muted-foreground mb-4">
              Last modified:{' '}
              {tokenData?.modifiedAt
                ? format(tokenData.modifiedAt, 'MMM d, yyyy HH:mm')
                : 'Never'}
            </p>
            {/* <p className="text-sm text-muted-foreground mb-4">
              Token:{' '}
              {tokenData?.token}
            </p> */}

            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild>
                <Button variant="destructive">
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Rotate Token
                </Button>
              </DialogTrigger>

              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Confirm token rotation</DialogTitle>
                  <DialogDescription>
                    This will generate a new Draegon token and invalidate the
                    current one. Any applications using the current token will
                    need to be updated with the new token. Are you sure you wish
                    to continue?
                  </DialogDescription>
                </DialogHeader>

                <DialogFooter className="mt-4">
                  <Button
                    variant="outline"
                    onClick={() => setIsOpen(false)}
                    disabled={isRotating}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleRotateToken}
                    disabled={isRotating}
                  >
                    {isRotating && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Yes, rotate token
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>
    </div>
  )
}
