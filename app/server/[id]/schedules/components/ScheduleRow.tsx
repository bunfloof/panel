'use client'

import { useEffect, useState, useCallback } from 'react'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { format } from 'date-fns'
import { CalendarIcon, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useRouter } from 'next/navigation'
import { ScheduleCronRow } from './ScheduleCronRow'
import { useServerStore } from '@/stores/serverStore'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import cronstrue from 'cronstrue'

interface ScheduleRowProps {
  schedule: Schedule
  onScheduleUpdate: (schedule: Schedule) => void
  onScheduleDelete: (scheduleId: number) => void
}

export function ScheduleRow({ schedule }: ScheduleRowProps) {
  const router = useRouter()
  const { server } = useServerStore()
  const [showBackupWarning, setShowBackupWarning] = useState(false)

  const handleViewDetails = () => {
    if (server) {
      router.push(`/server/${server.id}/schedules/${schedule.id}`)
    }
  }

  // Check if this schedule might create backups too frequently
  const checkBackupFrequency = useCallback((schedule: Schedule) => {
    // Check if schedule has backup tasks
    const hasBackupTasks = schedule.tasks.some(
      (task) => task.action === 'backup'
    )

    if (!hasBackupTasks) {
      setShowBackupWarning(false)
      return
    }

    try {
      const { minute, hour } = schedule.cron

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

      // Get description to see what kind of schedule we have
      const cronExpression = `${minute} ${hour} ${schedule.cron.dayOfMonth} ${schedule.cron.month} ${schedule.cron.dayOfWeek}`
      const description = cronstrue.toString(cronExpression).toLowerCase()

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
  }, [])

  useEffect(() => {
    checkBackupFrequency(schedule)
  }, [schedule, checkBackupFrequency])

  return (
    <div
      className="bg-card hover:bg-card/80 transition-colors border rounded-lg p-4 cursor-pointer"
      onClick={handleViewDetails}
    >
      <div className="flex items-center gap-4">
        <div className="hidden md:flex items-center justify-center w-10 h-10 rounded-full bg-primary/10">
          <CalendarIcon className="h-5 w-5 text-primary" />
        </div>

        <div className="flex-1">
          <div className="flex items-center">
            <h3 className="font-medium">{schedule.name}</h3>
            <Badge
              className={cn(
                'ml-2',
                schedule.isProcessing
                  ? 'bg-yellow-600'
                  : schedule.isActive
                  ? 'bg-green-600'
                  : 'bg-destructive/70'
              )}
            >
              {schedule.isProcessing
                ? 'Processing'
                : schedule.isActive
                ? 'Active'
                : 'Inactive'}
            </Badge>

            {showBackupWarning && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="ml-2">
                      <AlertCircle className="h-4 w-4 text-destructive" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="w-[220px]">
                      This schedule creates backups too frequently (more than 2
                      per 3 hours). Consider using a less frequent schedule.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Last run:{' '}
            {schedule.lastRunAt
              ? format(schedule.lastRunAt, "MMM d, yyyy 'at' h:mm a")
              : 'Never'}
          </p>
        </div>

        <div className="hidden md:block flex-shrink-0">
          <ScheduleCronRow cron={schedule.cron} />
        </div>

        <div className="flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              handleViewDetails()
            }}
          >
            View
          </Button>
        </div>
      </div>
    </div>
  )
}
