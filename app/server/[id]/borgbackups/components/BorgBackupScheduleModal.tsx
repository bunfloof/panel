'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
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
import { AlertCircle, Loader2 } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import cronstrue from 'cronstrue'
import {
  getBorgBackupSchedule,
  createOrUpdateBorgBackupSchedule,
  deleteBorgBackupSchedule,
} from '@/api/v1/borgbackupschedules'

interface BorgBackupScheduleModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onScheduleUpdated: () => void
}

const formSchema = z.object({
  minute: z.string().min(1, 'Minute is required'),
  hour: z.string().min(1, 'Hour is required'),
  dayOfMonth: z.string().min(1, 'Day of month is required'),
  month: z.string().min(1, 'Month is required'),
  dayOfWeek: z.string().min(1, 'Day of week is required'),
  isActive: z.boolean(),
  rotateBackups: z.boolean(),
})

type FormValues = z.infer<typeof formSchema>

// Cron presets for backup scheduling (minimum 3 hours)
const cronPresets = [
  { label: 'Once per 3 hours', value: '0 */3 * * *' },
  { label: 'Once per 6 hours', value: '0 */6 * * *' },
  { label: 'Once per 12 hours', value: '0 */12 * * *' },
  { label: 'Once per day (midnight)', value: '0 0 * * *' },
  { label: 'Once per day (noon)', value: '0 12 * * *' },
]

export function BorgBackupScheduleModal({
  open,
  onOpenChange,
  onScheduleUpdated,
}: BorgBackupScheduleModalProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [humanReadableCron, setHumanReadableCron] = useState('')
  const [showFrequencyWarning, setShowFrequencyWarning] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<string>('')
  const [hasExistingSchedule, setHasExistingSchedule] = useState(false)
  const [lastRunAt, setLastRunAt] = useState<string | null>(null)
  const [nextRunAt, setNextRunAt] = useState<string | null>(null)

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      minute: '0',
      hour: '*/3',
      dayOfMonth: '*',
      month: '*',
      dayOfWeek: '*',
      isActive: true,
      rotateBackups: true,
    },
  })

  const loadExistingSchedule = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      const response = await getBorgBackupSchedule(user.token, server.uuid)
      if (response.success && response.data) {
        const data = response.data
        setHasExistingSchedule(true)
        setLastRunAt(data.last_run_at)
        setNextRunAt(data.next_run_at)

        // Set form values
        form.setValue('minute', data.cron_minute)
        form.setValue('hour', data.cron_hour)
        form.setValue('dayOfMonth', data.cron_day_of_month)
        form.setValue('month', data.cron_month)
        form.setValue('dayOfWeek', data.cron_day_of_week)
        form.setValue('isActive', data.is_active)
        form.setValue('rotateBackups', data.rotate_backups)

        // Find matching preset
        const currentCron = `${data.cron_minute} ${data.cron_hour} ${data.cron_day_of_month} ${data.cron_month} ${data.cron_day_of_week}`
        const matchingPreset = cronPresets.find(
          (preset) => preset.value === currentCron
        )
        if (matchingPreset) {
          setSelectedPreset(matchingPreset.value)
        } else {
          setSelectedPreset('')
        }
      } else {
        setHasExistingSchedule(false)
        setLastRunAt(null)
        setNextRunAt(null)
      }
    } catch {
      // No existing schedule is not an error
      setHasExistingSchedule(false)
      setLastRunAt(null)
      setNextRunAt(null)
    } finally {
      setIsLoading(false)
    }
  }, [server?.uuid, user?.token, form])

  // Load existing schedule when modal opens
  useEffect(() => {
    if (open && server?.uuid && user?.token) {
      loadExistingSchedule()
    }
  }, [open, server?.uuid, user?.token, loadExistingSchedule])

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
      checkBackupFrequency(cronExpression)
    } catch {
      setShowFrequencyWarning(false)
    }
  }, [watchedValues])

  // Check if the cron schedule is more frequent than every 3 hours
  const checkBackupFrequency = (cronExpression: string) => {
    try {
      const [minute, hour] = cronExpression.split(' ')

      // Check for every minute
      if (minute === '*') {
        setShowFrequencyWarning(true)
        return
      }

      // Check for frequent minute intervals
      if (minute.startsWith('*/')) {
        const minuteInterval = parseInt(minute.substring(2))
        if (minuteInterval < 180 && hour === '*') {
          // Less than 3 hours in minutes
          setShowFrequencyWarning(true)
          return
        }
      }

      // Check for frequent hour intervals
      if (hour.startsWith('*/')) {
        const hourInterval = parseInt(hour.substring(2))
        if (hourInterval < 3) {
          setShowFrequencyWarning(true)
          return
        }
      }

      // Check for specific hours that would run more than every 3 hours
      if (hour === '*' || (hour.includes(',') && hour.split(',').length > 8)) {
        setShowFrequencyWarning(true)
        return
      }

      setShowFrequencyWarning(false)
    } catch {
      setShowFrequencyWarning(false)
    }
  }

  async function onSubmit(values: FormValues) {
    if (!server?.uuid || !user?.token) return

    if (showFrequencyWarning) {
      toast.error('Please use a schedule that runs at most once every 3 hours')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await createOrUpdateBorgBackupSchedule(
        user.token,
        server.uuid,
        {
          cron_minute: values.minute,
          cron_hour: values.hour,
          cron_day_of_month: values.dayOfMonth,
          cron_month: values.month,
          cron_day_of_week: values.dayOfWeek,
          is_active: values.isActive.toString(),
          rotate_backups: values.rotateBackups.toString(),
        }
      )

      if (response.success) {
        onScheduleUpdated()
        onOpenChange(false)
        toast.success(
          `Backup schedule ${
            hasExistingSchedule ? 'updated' : 'created'
          } successfully`
        )
      } else {
        toast.error('Failed to save backup schedule')
      }
    } catch (error: unknown) {
      console.error(error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to save backup schedule'
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function onDelete() {
    if (!server?.uuid || !user?.token) return

    setIsDeleting(true)
    try {
      const response = await deleteBorgBackupSchedule(user.token, server.uuid)
      if (response.success) {
        onScheduleUpdated()
        onOpenChange(false)
        toast.success('Backup schedule deleted successfully')
      } else {
        toast.error('Failed to delete backup schedule')
      }
    } catch (error: unknown) {
      console.error(error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Failed to delete backup schedule'
      toast.error(errorMessage)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {hasExistingSchedule
              ? 'Edit Backup Schedule'
              : 'Create Backup Schedule'}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading schedule...</span>
            </div>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="bg-card p-4 rounded-md border">
                <div className="mb-4">
                  <h3 className="font-medium">Schedule Presets</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Select a preset or customize your own schedule (minimum:
                    once every 3 hours)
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

                {showFrequencyWarning && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Schedule Too Frequent</AlertTitle>
                    <AlertDescription>
                      Backup schedules must run at most once every 3 hours to
                      prevent server overload. Please select a less frequent
                      schedule.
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
                name="rotateBackups"
                render={({ field }) => (
                  <FormItem className="bg-card p-4 rounded-md border flex flex-row items-center justify-between">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        Rotate Backups
                      </FormLabel>
                      <FormDescription>
                        Automatically delete the oldest unlocked backups when
                        storage is full.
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

              {/* Show schedule info if exists */}
              {(lastRunAt || nextRunAt) && (
                <div className="bg-muted p-4 rounded-md">
                  <h4 className="font-medium mb-2">Schedule Information</h4>
                  {lastRunAt && (
                    <p className="text-sm text-muted-foreground">
                      Last run: {new Date(lastRunAt).toLocaleString()}
                    </p>
                  )}
                  {nextRunAt && (
                    <p className="text-sm text-muted-foreground">
                      Next run: {new Date(nextRunAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-between">
                {hasExistingSchedule && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={onDelete}
                    disabled={isDeleting || isSubmitting}
                  >
                    {isDeleting ? 'Deleting...' : 'Delete Schedule'}
                  </Button>
                )}
                <div className="flex gap-2 ml-auto">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting || showFrequencyWarning}
                  >
                    {isSubmitting
                      ? 'Saving...'
                      : hasExistingSchedule
                      ? 'Save Changes'
                      : 'Create Schedule'}
                  </Button>
                </div>
              </div>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
