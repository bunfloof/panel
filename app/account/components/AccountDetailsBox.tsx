'use client'

import { useState } from 'react'
import { useUserStore } from '@/stores/userStore'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import updateAccountEmail from '@/api/account/updateAccountEmail'
import { httpErrorToHuman } from '@/api/http'

export default function AccountDetailsBox() {
  const { data: user, updateUserData } = useUserStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState({
    email: user?.email || '',
    password: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!values.email || !values.password) {
      return toast.error('Please provide both email and password')
    }

    setIsSubmitting(true)

    try {
      await updateAccountEmail(values.email, values.password)
      updateUserData({ email: values.email })
      toast.success('Email updated successfully')
      setValues({ ...values, password: '' })
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-primary-foreground border rounded-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-6 m-0">
          <div>
            <h2 className="text-xl font-semibold">Account Details</h2>
            <p className="text-sm text-muted-foreground py-3">
              Update your account email address.
            </p>
          </div>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={values.email}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Current Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                value={values.password}
                onChange={handleChange}
                disabled={isSubmitting}
                required
                placeholder="Enter your current password"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end border-t bg-background px-6 py-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Email
          </Button>
        </div>
      </form>
    </div>
  )
}
