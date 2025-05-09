'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import { join } from 'path'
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
  const params = useParams<{ id: string }>()
  const { directory } = useFilesStore()

  // Set up form validation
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
    // Combine directory with file name
    const fullPath = join(directory, values.fileName)

    // Call the parent callback
    onFileNamed(fullPath)

    // Reset form and close modal
    form.reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save File</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="fileName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>File Name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="filename.ext" autoFocus />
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

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save File</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
