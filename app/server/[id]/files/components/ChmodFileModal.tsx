'use client'

import { useState, useRef, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from './Modal'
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
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus input and place cursor at end when modal opens
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        const input = inputRef.current
        if (input) {
          input.focus()
          const len = input.value.length
          input.setSelectionRange(len, len)
        }
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [open])

  const { directory, setSelectedFiles } = useFilesStore()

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

      setSelectedFiles([])
      onOpenChange(false)

      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to change file permissions:', error)
      setError('Failed to change file permissions. Please try again.')
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>Change File Permissions</ModalTitle>
        </ModalHeader>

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
                    <Input
                      {...field}
                      ref={(el) => {
                        field.ref(el)
                        inputRef.current = el
                      }}
                      placeholder="0755"
                    />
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

            <ModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Update</Button>
            </ModalFooter>
          </form>
        </Form>
      </ModalContent>
    </Modal>
  )
}
