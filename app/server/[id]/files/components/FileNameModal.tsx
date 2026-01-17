'use client'

import { useRef, useEffect } from 'react'
import { join } from 'path'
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
import { Code } from '@/components/ui/code'
import { useFilesStore } from '@/stores/filesStore'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'

interface FileNameModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onFileNamed: (name: string) => void
}

export default function FileNameModal({
  open,
  onOpenChange,
  onFileNamed,
}: FileNameModalProps) {
  const { directory } = useFilesStore()
  const inputRef = useRef<HTMLInputElement>(null)

  // Focus input when modal opens
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        inputRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [open])

  const formSchema = z.object({
    fileName: z.string().min(1, 'Filename is required'),
  })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fileName: '',
    },
  })

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const fullPath = join(directory, values.fileName)
    onFileNamed(fullPath)
    form.reset()
    onOpenChange(false)
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>Save File</ModalTitle>
        </ModalHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="fileName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>File Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      ref={(el) => {
                        field.ref(el)
                        inputRef.current = el
                      }}
                      placeholder="filename.ext"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="text-sm text-gray-600">
              <p className="mb-1">This file will be saved as:</p>
              <Code>
                /home/container/
                <span className="text-blue-500">
                  {join(directory, form.watch('fileName')).replace(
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
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save File</Button>
            </ModalFooter>
          </form>
        </Form>
      </ModalContent>
    </Modal>
  )
}
