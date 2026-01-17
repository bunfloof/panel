'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { performPasswordReset } from '@/api/auth'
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

export function ResetPasswordClient({ token }: { token: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams?.get('email') || ''

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState({
    password: '',
    passwordConfirmation: '',
  })

  if (!email) {
    if (typeof window !== 'undefined') {
      router.replace('/oauth2-shibboleth/v1/profile/password/reset')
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

    if (!values.password || !values.passwordConfirmation) {
      return toast.error('All fields are required')
    }

    if (values.password.length < 8) {
      return toast.error('Password must be at least 8 characters long')
    }

    if (values.password !== values.passwordConfirmation) {
      return toast.error('Passwords do not match')
    }

    setIsSubmitting(true)

    try {
      const response = await performPasswordReset(email, {
        token,
        password: values.password,
        passwordConfirmation: values.passwordConfirmation,
      })

      toast.success('Your password has been reset successfully')

      if (response.redirectTo) {
        const redirectUrl = response.redirectTo

        if (redirectUrl.startsWith('/') && !redirectUrl.startsWith('/app')) {
          window.location.href = `/app${redirectUrl}`
        } else {
          window.location.href = redirectUrl
        }
      } else if (response.sendToLogin) {
        setTimeout(() => {
          router.push('/oauth2-shibboleth/v1/profile')
        }, 1500)
      }
    } catch (error) {
      toast.error(httpErrorToHuman(error))
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader className="space-y-1">
        <CardTitle className="text-2xl">Reset Password</CardTitle>
        <CardDescription>
          Create a new password for your account
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} disabled />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">New Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={values.password}
              onChange={handleChange}
              disabled={isSubmitting}
              minLength={8}
              required
            />
            <p className="text-xs text-muted-foreground">
              Password must be at least 8 characters long
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="passwordConfirmation">Confirm New Password</Label>
            <Input
              id="passwordConfirmation"
              name="passwordConfirmation"
              type="password"
              value={values.passwordConfirmation}
              onChange={handleChange}
              disabled={isSubmitting}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reset Password
          </Button>

          <div className="text-center">
            <Link
              href="/oauth2-shibboleth/v1/profile"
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
