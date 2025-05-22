'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { recaptchaConfig } from '@/config/recaptcha'

export default function RecaptchaNotice() {
  if (!recaptchaConfig.enabled) return null

  return (
    <Alert className="mt-4 text-xs">
      <AlertDescription>
        This site is protected by reCAPTCHA and the Google{' '}
        <a
          href="https://policies.google.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          Privacy Policy
        </a>{' '}
        and{' '}
        <a
          href="https://policies.google.com/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          Terms of Service
        </a>{' '}
        apply.
      </AlertDescription>
    </Alert>
  )
}
