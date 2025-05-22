'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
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
import RecaptchaNotice from '@/app/components/RecaptchaNotice'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState({
    username: '',
    password: '',
  })
  const { fetchUserData } = useUserStore()

  const {
    recaptchaRef,
    token,
    execute: executeRecaptcha,
    reset: resetRecaptcha,
    enabled: recaptchaEnabled,
    siteKey,
  } = useRecaptcha()

  // Get the 'from' parameter from URL if it exists
  const fromUrl = searchParams.get('from')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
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

          // If there's an intended URL in the response, use it
          // Otherwise check for fromUrl parameter or default to /
          const redirectUrl = response.intended
            ? response.intended
            : fromUrl || '/'

          router.push(redirectUrl)

          return
        }

        if (response.confirmationToken) {
          router.push(
            `/auth/login/checkpoint?token=${response.confirmationToken}`
          )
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

  return (
    <Card className="shadow-lg">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Login</CardTitle>
        <CardDescription>
          Enter your credentials to access your account
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username or Email</Label>
            <Input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              value={values.username}
              onChange={handleChange}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/auth/password/reset"
                className="text-xs text-muted-foreground hover:text-primary"
              >
                Forgot password?
              </Link>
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
                }}
              />
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign In
          </Button>

          <RecaptchaNotice />
        </form>
      </CardContent>
    </Card>
  )
}
