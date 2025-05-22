'use client'

import { useState, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import renameServer from '@/api/server/settings/renameServer'
import { httpErrorToHuman } from '@/api/http'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Loader2 } from 'lucide-react'

interface FormValues {
  name: string
  description: string
}

export default function RenameServerBox() {
  const { server, setServer } = useServerStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [values, setValues] = useState<FormValues>({
    name: '',
    description: '',
  })

  // Initialize form values when server data becomes available
  useEffect(() => {
    if (server) {
      setValues({
        name: server.name || '',
        description: server.description || '',
      })
    }
  }, [server])

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!server) return

    setIsSubmitting(true)

    try {
      // Call API to update server name
      await renameServer(server.uuid, values.name, values.description)

      // Update the Zustand store
      setServer({
        ...server,
        name: values.name,
        description: values.description,
      })

      // Show success message
      toast.success('Server details updated successfully')
    } catch (err: any) {
      console.error(err)
      toast.error(httpErrorToHuman(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-medium">Change Server Details</h2>

      <form
        onSubmit={handleSubmit}
        className="relative space-y-4 bg-primary-foreground p-4 rounded-lg border"
      >
        <div className="space-y-2">
          <Label htmlFor="name">Server Name</Label>
          <Input
            id="name"
            name="name"
            type="text"
            value={values.name}
            onChange={handleChange}
            required
            minLength={1}
            disabled={isSubmitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Server Description</Label>
          <Textarea
            id="description"
            name="description"
            rows={3}
            value={values.description || ''}
            onChange={handleChange}
            disabled={isSubmitting}
            placeholder="Optional server description"
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        </div>
      </form>
    </div>
  )
}
