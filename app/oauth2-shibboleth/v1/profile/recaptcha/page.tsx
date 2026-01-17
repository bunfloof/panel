'use client'

import { useState } from 'react'
import ReCAPTCHA from 'react-google-recaptcha'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { recaptchaConfig } from '@/config/recaptcha'

export default function RecaptchaTestPage() {
  const [verificationStatus, setVerificationStatus] = useState<string | null>(
    null
  )
  const [token, setToken] = useState<string | null>(null)

  const handleVerify = (token: string | null) => {
    setToken(token)
    setVerificationStatus('success')
  }

  const handleExpire = () => {
    setToken(null)
    setVerificationStatus('expired')
  }

  const handleError = () => {
    setToken(null)
    setVerificationStatus('error')
  }

  return (
    <Card className="shadow-lg max-w-lg mx-auto">
      <CardHeader>
        <CardTitle>reCAPTCHA Test</CardTitle>
        <CardDescription>
          This page is used to verify that reCAPTCHA is working properly.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-center">
          <p>Site Key: {recaptchaConfig.siteKey}</p>
          <p>Enabled: {recaptchaConfig.enabled ? 'Yes' : 'No'}</p>
        </div>

        {recaptchaConfig.enabled ? (
          <div className="flex flex-col items-center space-y-4">
            <ReCAPTCHA
              sitekey={recaptchaConfig.siteKey}
              onChange={handleVerify}
              onExpired={handleExpire}
              onError={handleError}
            />

            {verificationStatus && (
              <Alert
                className={
                  verificationStatus === 'success'
                    ? 'bg-green-100'
                    : verificationStatus === 'expired'
                    ? 'bg-amber-100'
                    : 'bg-red-100'
                }
              >
                <AlertTitle>
                  {verificationStatus === 'success'
                    ? 'Verification Successful'
                    : verificationStatus === 'expired'
                    ? 'Verification Expired'
                    : 'Verification Error'}
                </AlertTitle>
                <AlertDescription className="mt-2">
                  {verificationStatus === 'success' && (
                    <div>
                      <p>reCAPTCHA verification was successful.</p>
                      <p className="mt-2 break-all text-xs">
                        <strong>Token:</strong> {token?.substring(0, 20)}...
                      </p>
                    </div>
                  )}
                  {verificationStatus === 'expired' &&
                    'The reCAPTCHA verification has expired. Please try again.'}
                  {verificationStatus === 'error' &&
                    'There was an error with the reCAPTCHA verification.'}
                </AlertDescription>
              </Alert>
            )}
          </div>
        ) : (
          <Alert className="bg-amber-100">
            <AlertTitle>reCAPTCHA is Disabled</AlertTitle>
            <AlertDescription>
              reCAPTCHA is currently disabled in your configuration.
            </AlertDescription>
          </Alert>
        )}

        <Button
          variant="outline"
          className="w-full mt-4"
          onClick={() =>
            (window.location.href = '/app/oauth2-shibboleth/v1/profile')
          }
        >
          Return to Login
        </Button>
      </CardContent>
    </Card>
  )
}
