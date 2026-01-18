'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { loginCheckpoint } from '@/api/auth'
import { httpErrorToHuman } from '@/api/http'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default function CheckpointPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams?.get('token')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState('code')
  const [values, setValues] = useState({
    code: '',
    recoveryCode: '',
  })

  // Redirect to login if no token is present
  if (!token) {
    if (typeof window !== 'undefined') {
      router.replace('/ouath2-shibboleth/v1/profile/login')
    }
    return null
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const code = activeTab === 'code' ? values.code : ''
    const recoveryCode = activeTab === 'recovery' ? values.recoveryCode : ''

    if (activeTab === 'code' && !values.code) {
      return toast.error('Please enter your two-factor authentication code')
    }

    if (activeTab === 'recovery' && !values.recoveryCode) {
      return toast.error('Please enter your recovery code')
    }

    setIsSubmitting(true)

    try {
      const response = await loginCheckpoint(token, code, recoveryCode)

      if (response.complete) {
        // If there's an intended URL in the response, use it
        // Otherwise go to home
        const redirectUrl = response.intended || '/'

        // For direct browser navigation, we need to include /app if it's a relative URL
        // Next.js router automatically handles basePath, but window.location doesn't
        if (redirectUrl.startsWith('/') && !redirectUrl.startsWith('/app')) {
          window.location.href = `/app${redirectUrl}`
        } else {
          window.location.href = redirectUrl
        }
      }
    } catch (error) {
      toast.error(httpErrorToHuman(error))
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Two-Factor Authentication</CardTitle>
        <CardDescription>Verify your identity to continue</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="space-y-4"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="code">Authentication Code</TabsTrigger>
            <TabsTrigger value="recovery">Recovery Code</TabsTrigger>
          </TabsList>

          <form onSubmit={handleSubmit} className="space-y-4">
            <TabsContent value="code" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">Authentication Code</Label>
                <Input
                  id="code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={values.code}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  placeholder="Enter the code from your authenticator app"
                  autoFocus
                />
                <p className="text-sm text-muted-foreground">
                  Enter the verification code from your authentication app
                </p>
              </div>
            </TabsContent>

            <TabsContent value="recovery" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="recoveryCode">Recovery Code</Label>
                <Input
                  id="recoveryCode"
                  name="recoveryCode"
                  type="text"
                  value={values.recoveryCode}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  placeholder="Enter one of your recovery codes"
                  autoFocus
                />
                <p className="text-sm text-muted-foreground">
                  Enter one of the recovery codes you were provided when you set
                  up two-factor authentication
                </p>
              </div>
            </TabsContent>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Verify Identity
            </Button>

            <div className="text-center">
              <Link
                href="/ouath2-shibboleth/v1/profile/login"
                className="text-xs text-muted-foreground hover:text-primary"
              >
                Return to Login
              </Link>
            </div>
          </form>
        </Tabs>
      </CardContent>
    </Card>
  )
}
