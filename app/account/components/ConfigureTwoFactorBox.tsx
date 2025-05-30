'use client'

import { useState, useEffect, useCallback } from 'react'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Loader2, KeyRound, Info } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import getTwoFactorTokenData from '@/api/account/getTwoFactorTokenData'
import enableAccountTwoFactor from '@/api/account/enableAccountTwoFactor'
import disableAccountTwoFactor from '@/api/account/disableAccountTwoFactor'
import getTotp from '@/api/v1/client/getTotp'
import { httpErrorToHuman } from '@/api/http'

export default function ConfigureTwoFactorBox() {
  const { data: user, updateUserData } = useUserStore()
  const [isEnabled, setIsEnabled] = useState<boolean>(false)
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(true)
  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false)
  const [dialogType, setDialogType] = useState<
    'enable' | 'disable' | 'recovery'
  >('enable')
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [qrData, setQrData] = useState<{
    image_url_data: string
    secret: string
  } | null>(null)
  const [code, setCode] = useState<string>('')
  const [password, setPassword] = useState<string>('')
  const [recoveryTokens, setRecoveryTokens] = useState<string[]>([])

  const checkTotpStatus = useCallback(async () => {
    if (!user?.token) {
      setIsCheckingStatus(false)
      return
    }

    setIsCheckingStatus(true)
    try {
      const response = await getTotp(user.token)
      setIsEnabled(response.use_totp === 1)
    } catch (error) {
      console.error('Failed to check TOTP status:', error)
      // Fallback to user.useTotp if API fails
      setIsEnabled(user.useTotp || false)
    } finally {
      setIsCheckingStatus(false)
    }
  }, [user?.token, user?.useTotp])

  useEffect(() => {
    if (user) {
      checkTotpStatus()
    }
  }, [user, checkTotpStatus])

  const handleEnableClick = async () => {
    setDialogType('enable')
    setIsDialogOpen(true)
    setIsLoading(true)

    try {
      const data = await getTwoFactorTokenData()
      setQrData(data)
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisableClick = () => {
    setDialogType('disable')
    setIsDialogOpen(true)
    setPassword('')
  }

  const handleEnableSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!code || !password) {
      return toast.error('Both verification code and password are required')
    }

    if (code.length !== 6) {
      return toast.error('Verification code must be 6 digits')
    }

    setIsLoading(true)

    try {
      const tokens = await enableAccountTwoFactor(code, password)
      updateUserData({ useTotp: true })
      setRecoveryTokens(tokens)
      setDialogType('recovery')
      setCode('')
      setPassword('')
      // Refresh the actual TOTP status from the API
      await checkTotpStatus()
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisableSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!password) {
      return toast.error('Password is required')
    }

    setIsLoading(true)

    try {
      await disableAccountTwoFactor(password)
      updateUserData({ useTotp: false })
      setIsDialogOpen(false)
      toast.success('Two-factor authentication has been disabled')
      // Refresh the actual TOTP status from the API
      await checkTotpStatus()
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsLoading(false)
    }
  }

  const closeDialog = () => {
    if (!isLoading && dialogType !== 'recovery') {
      setIsDialogOpen(false)
      setCode('')
      setPassword('')
    }
  }

  // Format recovery tokens in pairs
  const formatRecoveryTokens = () => {
    const pairs: string[][] = []
    for (let i = 0; i < recoveryTokens.length; i += 2) {
      pairs.push([recoveryTokens[i], recoveryTokens[i + 1] || ''])
    }
    return pairs
  }

  return (
    <div className="bg-primary-foreground border rounded-lg">
      <div className="p-6 m-0">
        <div>
          <h2 className="text-xl font-semibold">Two-Factor Authentication</h2>
          <p className="text-sm text-muted-foreground py-3">
            {isEnabled
              ? 'Two-factor authentication is currently enabled on your account.'
              : 'Protect your account with two-factor authentication. You will be prompted for a code each time you log in.'}
          </p>
        </div>

        <div className="py-2">
          {isCheckingStatus ? (
            <div className="flex items-center">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              <span className="text-sm text-muted-foreground">
                Checking two-factor status...
              </span>
            </div>
          ) : isEnabled ? (
            <Button variant="destructive" onClick={handleDisableClick}>
              <KeyRound className="mr-2 h-4 w-4" />
              Disable Two-Factor
            </Button>
          ) : (
            <Button onClick={handleEnableClick}>
              <KeyRound className="mr-2 h-4 w-4" />
              Enable Two-Factor
            </Button>
          )}
        </div>
      </div>

      {/* Enable 2FA Dialog */}
      <Dialog
        open={isDialogOpen && dialogType === 'enable'}
        onOpenChange={closeDialog}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enable Two-Factor Authentication</DialogTitle>
            <DialogDescription>
              Scan the QR code below with your authenticator app (such as Google
              Authenticator or Authy).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleEnableSubmit} className="space-y-6">
            <div className="flex flex-col items-center justify-center space-y-4">
              {isLoading ? (
                <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
              ) : (
                qrData && (
                  <>
                    <div className="rounded-md bg-white p-2">
                      <QRCodeSVG value={qrData.image_url_data} size={180} />
                    </div>
                    <div className="font-mono text-sm">
                      {qrData.secret.match(/.{1,4}/g)?.join(' ')}
                    </div>
                  </>
                )
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Verification Code</Label>
                <Input
                  id="code"
                  type="text"
                  pattern="[0-9]*"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code from your app"
                  disabled={isLoading}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Current Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your current password"
                  disabled={isLoading}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={closeDialog}
                disabled={isLoading}
                type="button"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isLoading || code.length !== 6 || !password}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enable
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Disable 2FA Dialog */}
      <Dialog
        open={isDialogOpen && dialogType === 'disable'}
        onOpenChange={closeDialog}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Disable Two-Factor Authentication</DialogTitle>
            <DialogDescription>
              Enter your password to disable two-factor authentication. This
              will make your account less secure.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDisableSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="disable-password">Current Password</Label>
              <Input
                id="disable-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your current password"
                disabled={isLoading}
                required
              />
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={closeDialog}
                disabled={isLoading}
                type="button"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isLoading || !password}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Disable
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Recovery Tokens Dialog */}
      <Dialog open={isDialogOpen && dialogType === 'recovery'}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recovery Codes</DialogTitle>
            <DialogDescription>
              Store these recovery codes in a safe place. You can use them to
              access your account if you lose your authenticator device.
            </DialogDescription>
          </DialogHeader>

          <div className="mb-4 rounded-md border border-destructive bg-destructive/10 p-3 text-destructive">
            <div className="flex gap-2">
              <Info className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium">Important</p>
                <p className="text-sm">
                  These codes will not be shown again. If you lose them, you’ll
                  need to disable and re-enable two-factor authentication.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-md border bg-muted/50 font-mono text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4">
              {formatRecoveryTokens().map((pair, index) => (
                <div key={index} className="flex flex-wrap gap-x-4 gap-y-2">
                  <div className="flex gap-2">
                    <div className="text-muted-foreground w-5 flex-shrink-0">
                      {index * 2 + 1}.
                    </div>
                    <div className="break-all">{pair[0]}</div>
                  </div>
                  {pair[1] && (
                    <div className="flex gap-2">
                      <div className="text-muted-foreground w-5 flex-shrink-0">
                        {index * 2 + 2}.
                      </div>
                      <div className="break-all">{pair[1]}</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={() => {
                setIsDialogOpen(false)
                toast.success('Two-factor authentication has been enabled')
              }}
            >
              I’ve Saved These Codes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
