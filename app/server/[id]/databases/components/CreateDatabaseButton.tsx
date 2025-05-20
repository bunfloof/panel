'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ServerDatabase } from '@/api/server/databases/types'
import { createServerDatabase } from '@/api/server/databases'
import { useServerStore } from '@/stores/serverStore'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Plus } from 'lucide-react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

interface CreateDatabaseButtonProps {
  onDatabaseCreate: (database: ServerDatabase) => void
}

const formSchema = z.object({
  databaseName: z
    .string()
    .min(3, { message: 'Database name must be at least 3 characters.' })
    .max(48, { message: 'Database name must not exceed 48 characters.' })
    .regex(/^[\w\-.]{3,48}$/, {
      message:
        'Database name should only contain alphanumeric characters, underscores, dashes, and/or periods.',
    }),
  connectionsFrom: z
    .string()
    .regex(/^[\w\-/.%:]+$/, {
      message: 'A valid host address must be provided.',
    })
    .optional()
    .or(z.literal('')),
})

type FormValues = z.infer<typeof formSchema>

export function CreateDatabaseButton({
  onDatabaseCreate,
}: CreateDatabaseButtonProps) {
  const [open, setOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { server } = useServerStore()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      databaseName: '',
      connectionsFrom: '',
    },
  })

  const onSubmit = async (values: FormValues) => {
    if (!server) return

    setIsSubmitting(true)
    try {
      const database = await createServerDatabase(server.uuid, {
        databaseName: values.databaseName,
        connectionsFrom: values.connectionsFrom || '%',
      })

      onDatabaseCreate(database)
      setOpen(false)
      toast.success('Database created successfully')
      form.reset()
    } catch (error) {
      console.error(error)
      toast.error('Failed to create database')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen)
        if (!newOpen) form.reset()
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={!server}>
          <Plus className="h-4 w-4 mr-1" />
          New Database
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create new database</DialogTitle>
          <DialogDescription>
            Create a new database for your server.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="databaseName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Database Name</FormLabel>
                  <FormControl>
                    <Input placeholder="my_database" {...field} />
                  </FormControl>
                  <FormDescription>
                    A descriptive name for your database instance.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="connectionsFrom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Connections From</FormLabel>
                  <FormControl>
                    <Input placeholder="%" {...field} />
                  </FormControl>
                  <FormDescription>
                    Where connections should be allowed from. Leave blank to
                    allow connections from anywhere.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || !server}>
                {isSubmitting ? 'Creating...' : 'Create Database'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
