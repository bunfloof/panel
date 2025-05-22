'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import ReCAPTCHA from 'react-google-recaptcha'
import { requestPasswordResetEmail } from '@/api/auth'
import { httpErrorToHuman } from '@/api/http'
import { useRecaptcha } from '@/hooks/useRecaptcha'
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

export default function RequestPasswordResetPage() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [email, setEmail] = useState('')

  const {
    recaptchaRef,
    execute: executeRecaptcha,
    reset: resetRecaptcha,
    enabled: recaptchaEnabled,
    siteKey,
  } = useRecaptcha()

  // Function to handle the actual password reset request with token
  const handleResetSubmission = useCallback(
    async (recaptchaToken: string | null = null) => {
      try {
        await requestPasswordResetEmail(email, recaptchaToken || undefined)

        toast.success(
          'If that email exists in our system, you will receive password reset instructions shortly.'
        )

        setEmail('')
      } catch (error) {
        console.error('Password reset error:', error)
        toast.error(httpErrorToHuman(error))
      } finally {
        setIsSubmitting(false)

        // Reset recaptcha after request completes
        if (recaptchaEnabled) {
          resetRecaptcha()
        }
      }
    },
    [email, resetRecaptcha, recaptchaEnabled]
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email) {
      return toast.error('Please enter your email address')
    }

    setIsSubmitting(true)

    // If recaptcha is enabled, execute it and wait for the token
    if (recaptchaEnabled) {
      try {
        // Execute recaptcha to get token
        const recaptchaToken = await executeRecaptcha()
        // Submit the form with the token
        await handleResetSubmission(recaptchaToken)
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
      await handleResetSubmission(null)
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Reset Password</CardTitle>
        <CardDescription>
          Enter your email address to receive password reset instructions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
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
            Send Reset Link
          </Button>

          <RecaptchaNotice />

          <div className="text-center">
            <Link
              href="/auth/login"
              className="text-xs text-muted-foreground hover:text-primary"
            >
              Return to Login
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
