'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useFilesStore, fileBitsToString } from '@/stores/filesStore'
import { chmodFiles } from '@/api/server/files'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface File {
  file: string
  mode: string
}

interface ChmodFileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  files: File[]
  onComplete?: () => void
}

export default function ChmodFileModal({
  open,
  onOpenChange,
  files,
  onComplete,
}: ChmodFileModalProps) {
  const { server } = useServerStore()
  const serverId = server?.uuid as string
  const [error, setError] = useState<string | null>(null)

  const { directory, setSelectedFiles } = useFilesStore()

  // Set up form validation
  const formSchema = z.object({
    mode: z
      .string()
      .min(1, 'Mode is required')
      .regex(
        /^[0-7]{3,4}$/,
        'Mode must be a valid octal number (e.g., 0755 or 755)'
      ),
  })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mode: files.length > 1 ? '' : files[0].mode || '',
    },
  })

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setError(null)

    try {
      const data = files.map((f) => ({ file: f.file, mode: values.mode }))

      await chmodFiles(serverId, directory, data)

      // Clear selection and close modal
      setSelectedFiles([])
      onOpenChange(false)

      // Call the completion callback instead of reloading
      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to change file permissions:', error)
      setError('Failed to change file permissions. Please try again.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change File Permissions</DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="mode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>File Mode (Octal)</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="0755" autoFocus />
                  </FormControl>
                  <p className="text-sm text-gray-500 mt-1">
                    Enter the file permissions in octal format (e.g., 0755 or
                    755).
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {files.length > 1 && (
              <p className="text-sm text-gray-500">
                Changing permissions for {files.length} files.
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Update</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
