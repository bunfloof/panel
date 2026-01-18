'use client'

import { useState, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import ReCAPTCHA from 'react-google-recaptcha'
import { login } from '@/api/auth'
import { httpErrorToHuman } from '@/api/http'
import { useRecaptcha } from '@/hooks/useRecaptcha'
import { useUserStore } from '@/stores/userStore'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import requestPasswordResetEmail from '@/api/auth/requestPasswordResetEmail'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState({
    username: '',
    password: '',
  })
  const { fetchUserData } = useUserStore()

  // Forgot password states
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [resetEmailSent, setResetEmailSent] = useState('')

  const {
    recaptchaRef,
    execute: executeRecaptcha,
    reset: resetRecaptcha,
    enabled: recaptchaEnabled,
    siteKey,
  } = useRecaptcha()

  // Get the 'from' parameter from URL if it exists
  const fromUrl = searchParams?.get('from')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })

    // Clear email error if they're typing in the username field
    if (e.target.name === 'username' && emailError) {
      setEmailError('')
    }
  }

  // Function to handle the actual login API call with token
  const handleLoginSubmission = useCallback(
    async (recaptchaToken: string | null = null) => {
      try {
        const response = await login({
          username: values.username,
          password: values.password,
          recaptchaData: recaptchaToken,
        })

        if (response.complete) {
          // Fetch the user data to update the store
          await fetchUserData()

          // Priority order for redirect:
          // 1. 'from' URL parameter (user's intended destination)
          // 2. Server's intended URL from response
          // 3. Default to home page
          const redirectUrl = fromUrl || response.intended || '/'

          // Decode the fromUrl if it exists (since it's URL encoded in the URL)
          const finalRedirectUrl = fromUrl
            ? decodeURIComponent(fromUrl)
            : redirectUrl

          console.log('Redirecting to:', finalRedirectUrl) // Optional: for debugging

          router.push(finalRedirectUrl)

          return
        }

        if (response.confirmationToken) {
          // For 2FA/checkpoint, preserve the 'from' parameter
          const checkpointUrl = `/ouath2-shibboleth/v1/profile/login/checkpoint?token=${
            response.confirmationToken
          }${fromUrl ? `&from=${encodeURIComponent(fromUrl)}` : ''}`
          router.push(checkpointUrl)
        }
      } catch (error) {
        console.error('Login error:', error)
        toast.error(httpErrorToHuman(error))

        // Reset recaptcha on error
        if (recaptchaEnabled) {
          resetRecaptcha()
        }

        setIsSubmitting(false)
      }
    },
    [values, router, resetRecaptcha, recaptchaEnabled, fromUrl, fetchUserData]
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!values.username || !values.password) {
      return toast.error('Please enter your username and password')
    }

    setIsSubmitting(true)

    // If recaptcha is enabled, execute it and wait for the token
    if (recaptchaEnabled) {
      try {
        // Execute recaptcha to get token
        const recaptchaToken = await executeRecaptcha()
        // Submit the form with the token
        await handleLoginSubmission(recaptchaToken)
      } catch (error) {
        console.error('Recaptcha execution error:', error)
        toast.error(
          'There was a problem with the security verification. Please try again.'
        )
        setIsSubmitting(false)
        resetRecaptcha()
      }
    } else {
      // No recaptcha, just submit the form
      await handleLoginSubmission(null)
    }
  }

  const handleForgotPassword = async (e: React.MouseEvent) => {
    e.preventDefault()

    // Check if there's a value in the username field
    if (!values.username) {
      setEmailError('An email is required')
      return
    }

    // Check if the value looks like an email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(values.username)) {
      setEmailError('An email is required')
      return
    }

    setIsResettingPassword(true)

    try {
      // If recaptcha is enabled, execute it and wait for the token
      let recaptchaToken = null
      if (recaptchaEnabled) {
        recaptchaToken = await executeRecaptcha()
      }

      await requestPasswordResetEmail(
        values.username,
        recaptchaToken || undefined
      )

      // Show success dialog
      setResetEmailSent(values.username)
      setForgotPasswordOpen(true)
      setEmailError('')
    } catch (error) {
      console.error('Password reset request error:', error)
      toast.error(httpErrorToHuman(error))

      // Reset recaptcha on error
      if (recaptchaEnabled) {
        resetRecaptcha()
      }
    } finally {
      setIsResettingPassword(false)
    }
  }

  return (
    <>
      <Card className="shadow-xl backdrop-blur-lg bg-white/70 dark:bg-zinc-900/80 border-zinc-300 dark:border-white/10">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl">Authentication Service</CardTitle>
          <CardDescription>
            Enter your credentials to access FOXOMY PANEL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label
                htmlFor="username"
                className={emailError ? 'text-destructive' : ''}
              >
                Username or Email
              </Label>

              <div className="space-y-1">
                <Input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={values.username}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  required
                  className={`bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 ${
                    emailError ? 'border-destructive' : ''
                  }`}
                />
                {emailError && (
                  <p className="text-xs text-destructive">{emailError}</p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Button
                  variant="link"
                  type="button"
                  tabIndex={-1}
                  className="p-0 h-auto text-xs text-muted-foreground hover:text-primary"
                  onClick={handleForgotPassword}
                  disabled={isResettingPassword}
                >
                  {isResettingPassword ? (
                    <>
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Forgot password?'
                  )}
                </Button>
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={values.password}
                onChange={handleChange}
                disabled={isSubmitting}
                required
                className="bg-white dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700"
              />
            </div>

            {recaptchaEnabled && (
              <div className="hidden">
                <ReCAPTCHA
                  ref={recaptchaRef}
                  size="invisible"
                  sitekey={siteKey}
                  onExpired={() => {
                    resetRecaptcha()
                    setIsSubmitting(false)
                    setIsResettingPassword(false)
                  }}
                />
              </div>
            )}

            <Button
              type="submit"
              className="w-full bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-700 dark:hover:bg-zinc-600"
              disabled={isSubmitting}
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Sign In
            </Button>
          </form>
        </CardContent>
      </Card>

      <Dialog open={forgotPasswordOpen} onOpenChange={setForgotPasswordOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instructions sent</DialogTitle>
            <DialogDescription className="pt-4">
              We sent instructions to change your password to{' '}
              <span className="font-medium">{resetEmailSent}</span>, please
              check both your inbox and spam folder.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  )
}
