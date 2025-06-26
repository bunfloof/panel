'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Calendar, Settings, Loader2 } from 'lucide-react'
import cronstrue from 'cronstrue'
import { getBorgBackupSchedule } from '@/api/v1/borgbackupschedules'
import { BorgBackupScheduleModal } from '../../borgbackups/components/BorgBackupScheduleModal'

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

export default function BorgBackupScheduleRow() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [schedule, setSchedule] = useState<ScheduleData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [humanReadableCron, setHumanReadableCron] = useState('')
  const [showScheduleModal, setShowScheduleModal] = useState(false)

  const loadSchedule = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      const response = await getBorgBackupSchedule(user.token, server.uuid)
      if (response.success && response.data) {
        setSchedule(response.data)

        // Generate human-readable cron
        const cronExpression = `${response.data.cron_minute} ${response.data.cron_hour} ${response.data.cron_day_of_month} ${response.data.cron_month} ${response.data.cron_day_of_week}`
        try {
          let cronText = cronstrue.toString(cronExpression)
          // Clean up verbose parts
          cronText = cronText.replace(/^at 0 minutes past the hour,?\s*/i, '')
          cronText = cronText.replace(/^at 0 seconds past the minute,?\s*/i, '')
          cronText = cronText.replace(/,\s*at 0 minutes past the hour/i, '')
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
  }, [loadSchedule])

  const handleScheduleUpdated = () => {
    loadSchedule()
  }

  const getStatusText = () => {
    if (!schedule) {
      return 'Please setup a backup schedule now. You have a total of 50 backup slots.'
    }

    if (!schedule.is_active) {
      return `Disabled${
        schedule.rotate_backups ? ' with rotations enabled' : ''
      }`
    }

    let text = humanReadableCron.toLowerCase()

    if (schedule.rotate_backups) {
      text += ' with rotations'
    }

    return text
  }

  const getStatusColor = () => {
    if (!schedule) return 'text-red-500'
    if (!schedule.is_active) return 'text-yellow-600'
    return 'text-green-600'
  }

  return (
    <>
      <tr className="border-b odd:bg-muted/20">
        <th className="p-4 text-left font-medium text-muted-foreground">
          <div className="flex items-center gap-2">
            Automatic Backups
          </div>
        </th>
        <td className="px-4" colSpan={2}>
          <div className="flex items-center gap-2">
            {isLoading ? (
              <span className="text-sm text-muted-foreground flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading...
              </span>
            ) : (
              <span className={`text-sm ${getStatusColor()}`}>
                {getStatusText()}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowScheduleModal(true)}
            >
              {schedule ? (
                <>
                  <Settings className="w-4 h-4 mr-1" />
                  Manage
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4 mr-1" />
                  Setup
                </>
              )}
            </Button>
          </div>
        </td>
      </tr>

      <BorgBackupScheduleModal
        open={showScheduleModal}
        onOpenChange={setShowScheduleModal}
        onScheduleUpdated={handleScheduleUpdated}
      />
    </>
  )
}
