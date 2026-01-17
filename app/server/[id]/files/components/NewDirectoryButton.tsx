'use client'

import { useState, useRef, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { join } from 'path'
import { Button } from '@/components/ui/button'
import { FolderPlus } from 'lucide-react'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from './Modal'
import { Input } from '@/components/ui/input'
import { createDirectory } from '@/api/server/files'
import { useFilesStore } from '@/stores/filesStore'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Code } from '@/components/ui/code'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'

interface NewDirectoryButtonProps {
  className?: string
  onComplete?: () => void
}

export default function NewDirectoryButton({
  className,
  onComplete,
}: NewDirectoryButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const { directory } = useFilesStore()

  // Focus input when modal opens
  useEffect(() => {
    if (isDialogOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isDialogOpen])

  const formSchema = z.object({
    directoryName: z.string().min(1, 'Directory name is required'),
  })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      directoryName: '',
    },
  })

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true)
    setError(null)

    try {
      await createDirectory(serverId, directory, values.directoryName)

      form.reset()
      setIsDialogOpen(false)

      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to create directory:', error)
      setError('Failed to create directory. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsDialogOpen(true)}
        className={`w-full sm:w-auto ${className || ''}`}
      >
        <FolderPlus className="h-4 w-4 mr-2" />
        Create Directory
      </Button>

      <Modal open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <ModalContent>
          <ModalHeader>
            <ModalTitle>Create Directory</ModalTitle>
          </ModalHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <FormField
                control={form.control}
                name="directoryName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        ref={(el) => {
                          field.ref(el)
                          inputRef.current = el
                        }}
                        placeholder="Enter directory name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="text-sm text-muted-foreground">
                <span>This directory will be created as </span>
                <Code>
                  /home/container/
                  <span className="text-blue-500">
                    {join(directory, form.watch('directoryName')).replace(
                      /^(\.\.\/|\/)+/,
                      ''
                    )}
                  </span>
                </Code>
              </div>

              <ModalFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create'}
                </Button>
              </ModalFooter>
            </form>
          </Form>
        </ModalContent>
      </Modal>
    </>
  )
}
