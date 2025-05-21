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
import { useFilesStore } from '@/stores/filesStore'
import { renameFiles } from '@/api/server/files'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { basename, dirname } from 'path'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface RenameFileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  files: string[]
  useMoveTerminology?: boolean
  onComplete?: () => void
}

export default function RenameFileModal({
  open,
  onOpenChange,
  files,
  useMoveTerminology = false,
  onComplete,
}: RenameFileModalProps) {
  const [error, setError] = useState<string | null>(null)
  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const { directory, setSelectedFiles } = useFilesStore()

  // Set up form validation
  const formSchema = z.object({
    name: z.string().min(1, 'Name is required'),
  })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: useMoveTerminology
        ? ''
        : files.length === 1
        ? basename(files[0])
        : '',
    },
  })

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setError(null)

    try {
      // Format data for the API
      const data = files.map((file) => ({
        from: file,
        to: useMoveTerminology
          ? `${values.name}/${basename(file)}`
          : values.name,
      }))

      await renameFiles(serverId, directory, data)

      // Clear selection and close modal
      setSelectedFiles([])
      onOpenChange(false)

      // Call the completion callback instead of reloading
      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to rename/move file(s):', error)
      setError('Failed to rename/move file(s). Please try again.')
    }
  }

  const title = useMoveTerminology
    ? files.length === 1
      ? 'Move File'
      : 'Move Files'
    : files.length === 1
    ? 'Rename File'
    : 'Rename Files'

  const label = useMoveTerminology ? 'New Location' : 'New Name'

  const description = useMoveTerminology
    ? 'Enter the directory where you want to move the selected file(s).'
    : 'Enter the new name for the selected file.'

  const buttonText = useMoveTerminology ? 'Move' : 'Rename'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={
                        useMoveTerminology
                          ? '/path/to/directory'
                          : 'filename.ext'
                      }
                      autoFocus
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {useMoveTerminology && files.length > 1 && (
              <p className="text-sm text-gray-500">
                Moving {files.length} files to the specified directory.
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
              <Button type="submit">{buttonText}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
