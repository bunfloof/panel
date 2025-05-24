'use client'

import { useState, useEffect } from 'react'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { useServerStore } from '@/stores/serverStore'
import { createOrUpdateSchedule } from '@/api/server/schedules'
import { toast } from 'sonner'
import { z } from 'zod'
import { useForm, useWatch } from 'react-hook-form'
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
import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import cronstrue from 'cronstrue'

interface ScheduleModalProps {
  schedule?: Schedule
  open: boolean
  onOpenChange: (open: boolean) => void
  onScheduleSaved: (schedule: Schedule) => void
}

const formSchema = z.object({
  name: z.string().min(1, 'Schedule name is required'),
  minute: z.string().min(1, 'Minute is required'),
  hour: z.string().min(1, 'Hour is required'),
  dayOfMonth: z.string().min(1, 'Day of month is required'),
  month: z.string().min(1, 'Month is required'),
  dayOfWeek: z.string().min(1, 'Day of week is required'),
  onlyWhenOnline: z.boolean(),
  isActive: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

// Cron presets for common scheduling patterns
const cronPresets = [
  { label: 'Once per minute', value: '* * * * *' },
  { label: 'Once per 5 minutes', value: '*/5 * * * *' },
  { label: 'Once per 15 minutes', value: '*/15 * * * *' },
  { label: 'Once per 30 minutes', value: '*/30 * * * *' },
  { label: 'Once per hour', value: '0 * * * *' },
  { label: 'Once per 2 hours', value: '0 */2 * * *' },
  { label: 'Once per day (midnight)', value: '0 0 * * *' },
  { label: 'Once per day (noon)', value: '0 12 * * *' },
  { label: 'Once per week (Sunday midnight)', value: '0 0 * * 0' },
  { label: 'Once per month (1st at midnight)', value: '0 0 1 * *' },
]

export function ScheduleModal({
  schedule,
  open,
  onOpenChange,
  onScheduleSaved,
}: ScheduleModalProps) {
  const { server } = useServerStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [humanReadableCron, setHumanReadableCron] = useState('')
  const [showBackupWarning, setShowBackupWarning] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<string>('')
  const [hasBackupTasks, setHasBackupTasks] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: schedule?.name || '',
      minute: schedule?.cron.minute || '*/5',
      hour: schedule?.cron.hour || '*',
      dayOfMonth: schedule?.cron.dayOfMonth || '*',
      month: schedule?.cron.month || '*',
      dayOfWeek: schedule?.cron.dayOfWeek || '*',
      onlyWhenOnline: schedule?.onlyWhenOnline ?? true,
      isActive: schedule?.isActive ?? true,
    },
  })

  // Check if the schedule has any backup tasks
  useEffect(() => {
    if (schedule?.tasks) {
      const backupTask = schedule.tasks.find((task) => task.action === 'backup')
      setHasBackupTasks(!!backupTask)
    } else {
      setHasBackupTasks(false)
    }
  }, [schedule])

  // Find matching preset for current cron expression when modal opens
  useEffect(() => {
    if (schedule) {
      const currentCron = `${schedule.cron.minute} ${schedule.cron.hour} ${schedule.cron.dayOfMonth} ${schedule.cron.month} ${schedule.cron.dayOfWeek}`

      const matchingPreset = cronPresets.find(
        (preset) => preset.value === currentCron
      )
      if (matchingPreset) {
        setSelectedPreset(matchingPreset.value)
      } else {
        setSelectedPreset('')
      }
    }
  }, [schedule, open])

  // Apply a cron preset
  const applyPreset = (preset: string) => {
    setSelectedPreset(preset)
    const [minute, hour, dayOfMonth, month, dayOfWeek] = preset.split(' ')
    form.setValue('minute', minute)
    form.setValue('hour', hour)
    form.setValue('dayOfMonth', dayOfMonth)
    form.setValue('month', month)
    form.setValue('dayOfWeek', dayOfWeek)
  }

  // Watch form values for cron expression updates
  const watchedValues = useWatch({
    control: form.control,
    name: ['minute', 'hour', 'dayOfMonth', 'month', 'dayOfWeek'],
  })

  // Update human-readable description when cron values change
  useEffect(() => {
    const [minute, hour, dayOfMonth, month, dayOfWeek] = watchedValues || []

    if (!minute || !hour || !dayOfMonth || !month || !dayOfWeek) {
      return
    }

    try {
      const cronExpression = `${minute} ${hour} ${dayOfMonth} ${month} ${dayOfWeek}`
      setHumanReadableCron(cronstrue.toString(cronExpression))

      // Check for potential backup abuse only if the schedule has backup tasks
      if (hasBackupTasks) {
        checkBackupFrequency(cronExpression)
      } else {
        setShowBackupWarning(false)
      }
    } catch {
      // In case of parsing errors, don't show warning
      setShowBackupWarning(false)
    }
  }, [watchedValues, hasBackupTasks])

  // Check if the cron schedule might create too many backups
  const checkBackupFrequency = (cronExpression: string) => {
    try {
      const [minute, hour] = cronExpression.split(' ')

      // Simple check for high-frequency schedules
      if (minute === '*') {
        // Every minute
        setShowBackupWarning(true)
        return
      }

      if (minute.startsWith('*/')) {
        // */n syntax
        const interval = parseInt(minute.substring(2))
        if (interval < 90 && hour === '*') {
          // Less than 90 minutes between backups
          setShowBackupWarning(true)
          return
        }
      }

      setShowBackupWarning(false)
    } catch {
      // In case of parsing errors, don't show warning
      setShowBackupWarning(false)
    }
  }

  async function onSubmit(values: FormValues) {
    if (!server) return

    setIsSubmitting(true)
    try {
      const savedSchedule = await createOrUpdateSchedule(server.uuid, {
        id: schedule?.id,
        name: values.name,
        cron: {
          minute: values.minute,
          hour: values.hour,
          dayOfMonth: values.dayOfMonth,
          month: values.month,
          dayOfWeek: values.dayOfWeek,
        },
        onlyWhenOnline: values.onlyWhenOnline,
        isActive: values.isActive,
      })

      onScheduleSaved(savedSchedule)
      onOpenChange(false)
      toast.success(`Schedule ${schedule ? 'updated' : 'created'} successfully`)
    } catch (error) {
      console.error(error)
      toast.error(`Failed to ${schedule ? 'update' : 'create'} schedule`)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {schedule ? 'Edit Schedule' : 'Create Schedule'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="bg-card p-4 rounded-md border">
              <div className="mb-4">
                <h3 className="font-medium">Common Schedule Presets</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Select a preset or customize your own schedule
                </p>
              </div>

              <Select onValueChange={applyPreset} value={selectedPreset}>
                <SelectTrigger className="w-full mb-4">
                  <SelectValue placeholder="Select a preset schedule" />
                </SelectTrigger>
                <SelectContent>
                  {cronPresets.map((preset) => (
                    <SelectItem key={preset.value} value={preset.value}>
                      {preset.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {humanReadableCron && (
                <div className="text-sm bg-muted p-3 rounded-md mb-4">
                  <span className="font-medium">Schedule will run: </span>
                  {humanReadableCron}
                </div>
              )}

              {showBackupWarning && hasBackupTasks && (
                <Alert variant="destructive" className="mb-4">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Potential Backup Abuse</AlertTitle>
                  <AlertDescription>
                    This schedule may create backups too frequently (more than 2
                    per 3 hours). Please consider using a less frequent schedule
                    like once per 90 minutes minimum.
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <FormField
                  control={form.control}
                  name="minute"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Minute</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hour"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hour</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="dayOfMonth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Day (Month)</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="month"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Month</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="dayOfWeek"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Day (Week)</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <FormField
              control={form.control}
              name="onlyWhenOnline"
              render={({ field }) => (
                <FormItem className="bg-card p-4 rounded-md border flex flex-row items-center justify-between">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      Only When Server Is Online
                    </FormLabel>
                    <FormDescription>
                      Only execute this schedule when the server is in a running
                      state.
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

            <FormField
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <FormItem className="bg-card p-4 rounded-md border flex flex-row items-center justify-between">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Active</FormLabel>
                    <FormDescription>
                      Disabling this will prevent the schedule from running
                      automatically.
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
                {schedule ? 'Save Changes' : 'Create Schedule'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
