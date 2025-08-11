'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Clock, Settings } from 'lucide-react'
import cronstrue from 'cronstrue'
import { getBorgBackupSchedule } from '@/api/v1/borgbackupschedules'

interface BorgBackupScheduleStatusProps {
  onEditSchedule: () => void
  refreshTrigger?: number
}

interface ScheduleData {
  server_uuid: string
  cron_minute: string
  cron_hour: string
  cron_day_of_month: string
  cron_month: string
  cron_day_of_week: string
  is_active: boolean
  rotate_backups: boolean
  last_run_at: string | null
  next_run_at: string | null
  created_at: string
  updated_at: string
}

// Helper function to convert UTC cron hour to local time
function convertUTCCronToLocal(cronHour: string, cronMinute: string) {
  const utcHour = parseInt(cronHour)
  const minute = parseInt(cronMinute)

  // Create a Date object for today at the UTC time
  const utcDate = new Date()
  utcDate.setUTCHours(utcHour, minute, 0, 0)

  // Get the local hour and minute
  const localHour = utcDate.getHours()
  const localMinute = utcDate.getMinutes()

  return {
    hour: localHour.toString(),
    minute: localMinute.toString(),
  }
}

// Helper function to calculate next run time based on cron schedule
function calculateNextRunTime(schedule: ScheduleData): Date {
  const { hour, minute } = convertUTCCronToLocal(
    schedule.cron_hour,
    schedule.cron_minute
  )
  const localHour = parseInt(hour)
  const localMinute = parseInt(minute)

  const now = new Date()
  const nextRun = new Date()

  // Set to the scheduled time today
  nextRun.setHours(localHour, localMinute, 0, 0)

  // If the time has already passed today, schedule for tomorrow
  if (nextRun <= now) {
    nextRun.setDate(nextRun.getDate() + 1)
  }

  // Handle day-specific schedules (simplified for daily backups)
  // For more complex cron expressions, we'd need more logic here

  return nextRun
}

export function BorgBackupScheduleStatus({
  onEditSchedule,
  refreshTrigger,
}: BorgBackupScheduleStatusProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [schedule, setSchedule] = useState<ScheduleData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [humanReadableCron, setHumanReadableCron] = useState('')

  const loadSchedule = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      const response = await getBorgBackupSchedule(user.token, server.uuid)
      if (response.success && response.data) {
        setSchedule(response.data)

        // Generate human-readable cron with local time conversion
        const { hour: localHour, minute: localMinute } = convertUTCCronToLocal(
          response.data.cron_hour,
          response.data.cron_minute
        )
        const localCronExpression = `${localMinute} ${localHour} ${response.data.cron_day_of_month} ${response.data.cron_month} ${response.data.cron_day_of_week}`
        try {
          let cronText = cronstrue.toString(localCronExpression)
          // Clean up verbose parts and remove leading zeros
          cronText = cronText.replace(/^at 0 minutes past the hour,?\s*/i, '')
          cronText = cronText.replace(/^at 0 seconds past the minute,?\s*/i, '')
          cronText = cronText.replace(/,\s*at 0 minutes past the hour/i, '')
          // Remove leading zeros from times (e.g., "08:00 am" -> "8:00 am")
          cronText = cronText.replace(/\b0(\d):/g, '$1:')
          setHumanReadableCron(cronText)
        } catch {
          setHumanReadableCron('Custom schedule')
        }
      } else {
        setSchedule(null)
        setHumanReadableCron('')
      }
    } catch {
      setSchedule(null)
      setHumanReadableCron('')
    } finally {
      setIsLoading(false)
    }
  }, [server?.uuid, user?.token])

  useEffect(() => {
    loadSchedule()
  }, [server?.uuid, user?.token, refreshTrigger, loadSchedule])

  if (isLoading) {
    return (
      <div className="flex items-center justify-between text-md text-muted-foreground">
        <span>Loading backup schedule...</span>
      </div>
    )
  }

  if (!schedule) {
    return (
      <div className="flex items-center justify-between">
        <span className="text-md text-muted-foreground text-red-500">
          No automatic backup schedule configured. Please setup automatic
          backups.
        </span>
        <Button variant="outline" size="sm" onClick={onEditSchedule}>
          <Clock className="h-4 w-4 mr-2" />
          Setup Schedule
        </Button>
      </div>
    )
  }

  const getStatusText = () => {
    if (!schedule.is_active) {
      return `Automatic backups are disabled${
        schedule.rotate_backups ? ' with rotations enabled' : ''
      }.`
    }

    let text = `Automatic backups run ${humanReadableCron.toLowerCase()}`

    if (schedule.rotate_backups) {
      text += ' with rotations enabled'
    }

    text += '.'

    // Calculate and display next run time locally
    try {
      const nextRunTime = calculateNextRunTime(schedule)
      text += ` Next backup: ${nextRunTime.toLocaleString()}.`
    } catch (error) {
      // If calculation fails, fall back to API's next_run_at if available
      if (schedule.next_run_at) {
        text += ` Next backup: ${new Date(
          schedule.next_run_at
        ).toLocaleString()}.`
      }
    }

    return text
  }

  return (
    <div className="flex items-center justify-between">
      <span className="text-md text-green-600">{getStatusText()}</span>
      <Button variant="outline" size="sm" onClick={onEditSchedule}>
        <Settings className="h-4 w-4 mr-2" />
        Manage Schedule
      </Button>
    </div>
  )
}
