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
import { renameFiles } from '@/api/server/files'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { basename } from 'path'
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
  const inputRef = useRef<HTMLInputElement>(null)
  const serverId = server?.uuid as string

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
      const data = files.map((file) => ({
        from: file,
        to: useMoveTerminology
          ? `${values.name}/${basename(file)}`
          : values.name,
      }))

      await renameFiles(serverId, directory, data)

      setSelectedFiles([])
      onOpenChange(false)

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
  const buttonText = useMoveTerminology ? 'Move' : 'Rename'

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{title}</ModalTitle>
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{label}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      ref={(el) => {
                        field.ref(el)
                        inputRef.current = el
                      }}
                      placeholder={
                        useMoveTerminology
                          ? '/path/to/directory'
                          : 'filename.ext'
                      }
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

            <ModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">{buttonText}</Button>
            </ModalFooter>
          </form>
        </Form>
      </ModalContent>
    </Modal>
  )
}
