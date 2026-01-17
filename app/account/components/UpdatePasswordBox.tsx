'use client'

import { useState } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import updateAccountPassword from '@/api/account/updateAccountPassword'
import { httpErrorToHuman } from '@/api/http'

export default function UpdatePasswordBox() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState({
    current: '',
    password: '',
    confirmPassword: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!values.current || !values.password || !values.confirmPassword) {
      return toast.error('All fields are required')
    }

    if (values.password.length < 8) {
      return toast.error('Password must be at least 8 characters long')
    }

    if (values.password !== values.confirmPassword) {
      return toast.error('Passwords do not match')
    }

    setIsSubmitting(true)

    try {
      await updateAccountPassword(values)
      toast.success(
        'Password updated successfully. Please log in again with your new password.'
      )

      // Redirect to login after password change
      setTimeout(() => {
        window.location.href = '/app/oauth2-shibboleth/v1/profile'
      }, 2000)
    } catch (error) {
      toast.error(httpErrorToHuman(error))
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-primary-foreground border rounded-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-6 m-0">
          <div>
            <h2 className="text-xl font-semibold">Update Password</h2>
            <p className="text-sm text-muted-foreground py-3">
              Change your account password. You will need to log in again after
              changing your password.
            </p>
          </div>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="current">Current Password</Label>
              <Input
                id="current"
                name="current"
                type="password"
                value={values.current}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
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
                required
                minLength={8}
              />
              <p className="text-xs text-muted-foreground">
                Your password should be at least 8 characters long.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={values.confirmPassword}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end border-t bg-background px-6 py-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Password
          </Button>
        </div>
      </form>
    </div>
  )
}
