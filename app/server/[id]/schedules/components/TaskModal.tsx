'use client'

import { useState, useEffect } from 'react'
import { Schedule, Task } from '@/api/server/schedules/getServerSchedules'
import { useServerStore } from '@/stores/serverStore'
import { createOrUpdateScheduleTask } from '@/api/server/schedules'
import { toast } from 'sonner'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import cronstrue from 'cronstrue'

interface TaskModalProps {
  schedule: Schedule
  task?: Task
  open: boolean
  onOpenChange: (open: boolean) => void
  onTaskSaved: (schedule: Schedule) => void
}

const formSchema = z.object({
  action: z.string().min(1),
  payload: z.string().optional(),
  timeOffset: z.coerce
    .number()
    .min(0, 'Time offset must be at least 0 seconds')
    .max(900, 'Time offset must be less than 900 seconds'),
  continueOnFailure: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

export function TaskModal({
  schedule,
  task,
  open,
  onOpenChange,
  onTaskSaved,
}: TaskModalProps) {
  const { server } = useServerStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showBackupWarning, setShowBackupWarning] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      action: task?.action || 'command',
      payload: task?.payload || '',
      timeOffset: task?.timeOffset || 0,
      continueOnFailure: task?.continueOnFailure || false,
    },
  })

  // Get the current action value
  const actionValue = form.watch('action')

  // Handle payload default values when action changes
  useEffect(() => {
    // Only set default for power actions if payload is empty
    if (actionValue === 'power' && !form.getValues('payload')) {
      form.setValue('payload', 'start')
    }
  }, [actionValue, form])

  // Reset form when modal opens/closes or task changes
  useEffect(() => {
    if (open) {
      form.reset({
        action: task?.action || 'command',
        payload: task?.payload || '',
        timeOffset: task?.timeOffset || 0,
        continueOnFailure: task?.continueOnFailure || false,
      })
    }
  }, [open, task, form])

  // Check if this schedule might create backups too frequently
  useEffect(() => {
    if (actionValue === 'backup') {
      try {
        const cronExpression = `${schedule.cron.minute} ${schedule.cron.hour} ${schedule.cron.dayOfMonth} ${schedule.cron.month} ${schedule.cron.dayOfWeek}`

        // Get description to see what kind of schedule we have
        const description = cronstrue.toString(cronExpression).toLowerCase()

        // Simple checks for high-frequency schedules
        if (schedule.cron.minute === '*') {
          // Every minute
          setShowBackupWarning(true)
          return
        }

        if (schedule.cron.minute.startsWith('*/')) {
          // */n syntax
          const interval = parseInt(schedule.cron.minute.substring(2))
          if (interval < 90 && schedule.cron.hour === '*') {
            // Less than 90 minutes between backups
            setShowBackupWarning(true)
            return
          }
        }

        // Check for obvious frequent backup schedules
        if (
          description.includes('every minute') ||
          description.includes('every 5 minutes') ||
          description.includes('every 10 minutes') ||
          description.includes('every 15 minutes') ||
          description.includes('every 30 minutes')
        ) {
          setShowBackupWarning(true)
          return
        }

        setShowBackupWarning(false)
      } catch {
        // In case of parsing errors, don't show warning
        setShowBackupWarning(false)
      }
    } else {
      setShowBackupWarning(false)
    }
  }, [actionValue, schedule])

  async function onSubmit(values: FormValues) {
    if (!server) return

    setIsSubmitting(true)
    try {
      const savedTask = await createOrUpdateScheduleTask(
        server.uuid,
        schedule.id,
        task?.id,
        {
          action: values.action,
          payload: values.payload || '',
          timeOffset: values.timeOffset,
          continueOnFailure: values.continueOnFailure,
        }
      )

      // Update the schedule with the new/updated task
      const updatedTasks = task
        ? schedule.tasks.map((t) => (t.id === task.id ? savedTask : t))
        : [...schedule.tasks, savedTask]

      onTaskSaved({
        ...schedule,
        tasks: updatedTasks,
      })

      onOpenChange(false)
      toast.success(`Task ${task ? 'updated' : 'created'} successfully`)
    } catch (error) {
      console.error(error)
      toast.error(`Failed to ${task ? 'update' : 'create'} task`)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {task ? 'Edit Task' : 'Create Task'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <FormField
                control={form.control}
                name="action"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>Action</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select an action" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="command">Send Command</SelectItem>
                        <SelectItem value="power">Send Power Action</SelectItem>
                        {/* <SelectItem value="backup">Create Backup</SelectItem> */}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timeOffset"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormLabel>Time Offset (seconds)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        onChange={(e) =>
                          field.onChange(parseInt(e.target.value))
                        }
                      />
                    </FormControl>
                    <FormDescription>
                      Seconds to wait before running this task.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {showBackupWarning && actionValue === 'backup' && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Potential Backup Abuse</AlertTitle>
                <AlertDescription>
                  This schedule may create backups too frequently (more than 2
                  per 3 hours). Please consider using a less frequent schedule
                  like once per 90 minutes minimum.
                </AlertDescription>
              </Alert>
            )}

            <FormField
              control={form.control}
              name="payload"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {actionValue === 'command'
                      ? 'Command'
                      : actionValue === 'power'
                      ? 'Power Action'
                      : 'Ignored Files'}
                  </FormLabel>

                  {actionValue === 'power' ? (
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value || 'start'}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a power action" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="start">Start the server</SelectItem>
                        <SelectItem value="restart">
                          Restart the server
                        </SelectItem>
                        <SelectItem value="stop">Stop the server</SelectItem>
                        <SelectItem value="kill">
                          Terminate the server
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={6}
                        placeholder={
                          actionValue === 'backup'
                            ? 'Optional. Ignored files or folders.'
                            : 'Command to execute'
                        }
                      />
                    </FormControl>
                  )}
                  {actionValue === 'backup' && (
                    <FormDescription>
                      Optional. Include files and folders to exclude in this
                      backup. By default, the contents of your .pteroignore file
                      will be used.
                    </FormDescription>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="continueOnFailure"
              render={({ field }) => (
                <FormItem className="bg-card p-4 rounded-md border flex flex-row items-center justify-between">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Continue on Failure
                    </FormLabel>
                    <FormDescription>
                      Future tasks will be run when this task fails.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {task ? 'Save Changes' : 'Create Task'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
