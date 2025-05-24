'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import {
  getServerSchedule,
  deleteSchedule,
  triggerScheduleExecution,
} from '@/api/server/schedules'
import { Schedule } from '@/api/server/schedules/getServerSchedules'
import { Button } from '@/components/ui/button'
import { PencilIcon, PlayIcon, TrashIcon, ChevronRightIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { format } from 'date-fns'
import { ScheduleCronBox } from '../components/ScheduleCronBox'
import { ScheduleTaskRow } from '../components/ScheduleTaskRow'
import { ScheduleModal } from '../components/ScheduleModal'
import { CreateTaskButton } from '../components/CreateTaskButton'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import cronstrue from 'cronstrue'

interface ScheduleDetailsClientProps {
  serverId: string
  scheduleId: number
}

export default function ScheduleDetailsClient({
  serverId,
  scheduleId,
}: ScheduleDetailsClientProps) {
  const router = useRouter()
  const { server } = useServerStore()
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isExecuting, setIsExecuting] = useState(false)
  const [showBackupWarning, setShowBackupWarning] = useState(false)

  const fetchSchedule = useCallback(async () => {
    if (!server) return

    try {
      setIsLoading(true)
      const data = await getServerSchedule(server.uuid, scheduleId)
      setSchedule(data)
    } catch (error) {
      console.error(error)
      toast.error('Failed to load schedule details')
    } finally {
      setIsLoading(false)
    }
  }, [server, scheduleId])

  // Check if this schedule might create backups too frequently
  const checkBackupFrequency = useCallback((schedule: Schedule) => {
    // Check if schedule has backup tasks
    const hasBackupTasks = schedule.tasks.some(task => task.action === 'backup');
    
    if (!hasBackupTasks) {
      setShowBackupWarning(false);
      return;
    }
    
    try {
      const { minute, hour } = schedule.cron;
      
      // Simple check for high-frequency schedules
      if (minute === '*') {
        // Every minute
        setShowBackupWarning(true);
        return;
      }
      
      if (minute.startsWith('*/')) {
        // */n syntax
        const interval = parseInt(minute.substring(2));
        if (interval < 90 && hour === '*') {
          // Less than 90 minutes between backups
          setShowBackupWarning(true);
          return;
        }
      }
      
      // Get description to see what kind of schedule we have
      const cronExpression = `${minute} ${hour} ${schedule.cron.dayOfMonth} ${schedule.cron.month} ${schedule.cron.dayOfWeek}`;
      const description = cronstrue.toString(cronExpression).toLowerCase();
      
      // Check for obvious frequent backup schedules
      if (
        description.includes('every minute') ||
        description.includes('every 5 minutes') ||
        description.includes('every 10 minutes') ||
        description.includes('every 15 minutes') ||
        description.includes('every 30 minutes')
      ) {
        setShowBackupWarning(true);
        return;
      }
      
      setShowBackupWarning(false);
    } catch (error) {
      // In case of parsing errors, don't show warning
      console.error(error)
      setShowBackupWarning(false);
    }
  }, []);

  useEffect(() => {
    if (server) {
      fetchSchedule()
    }
  }, [server, fetchSchedule])
  
  useEffect(() => {
    if (schedule) {
      checkBackupFrequency(schedule);
    }
  }, [schedule, checkBackupFrequency]);

  const handleDeleteSchedule = async () => {
    if (!server || !schedule) return

    setIsDeleting(true)
    try {
      await deleteSchedule(server.uuid, schedule.id)
      toast.success('Schedule deleted successfully')
      router.push(`/server/${serverId}/schedules`)
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete schedule')
      setIsDeleting(false)
    }
  }

  const handleRunSchedule = async () => {
    if (!server || !schedule) return

    setIsExecuting(true)
    try {
      await triggerScheduleExecution(server.uuid, schedule.id)
      toast.success('Schedule is now being processed')

      // Update the schedule to show processing state
      setSchedule({
        ...schedule,
        isProcessing: true,
      })
    } catch (error) {
      console.error(error)
      toast.error('Failed to run schedule')
    } finally {
      setIsExecuting(false)
    }
  }

  const handleUpdateSchedule = (updatedSchedule: Schedule) => {
    setSchedule(updatedSchedule)
  }

  const handleUpdateTask = useCallback((updatedSchedule: Schedule) => {
    setSchedule(updatedSchedule)
  }, [])

  if (!server) {
    return (
      <div className="flex justify-center items-center h-32">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6">
      {/* Minimal breadcrumb navigation */}
      <div className="mb-4">
        <nav className="flex items-center text-sm text-muted-foreground">
          <Link href={`/server/${serverId}/schedules`} className="hover:text-foreground transition-colors">
            Schedules
          </Link>
          <ChevronRightIcon className="h-4 w-4 mx-2" />
          <span className="text-foreground font-medium">
            {!isLoading && schedule ? schedule.name : `Schedule #${scheduleId}`}
          </span>
        </nav>
      </div>

      {isLoading || !schedule ? (
        <div className="flex justify-center items-center h-32">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {showBackupWarning && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Potential Backup Abuse</AlertTitle>
              <AlertDescription>
                This schedule may create backups too frequently (more than 2 per 3 hours).
                Please consider using a less frequent schedule like once per 90 minutes minimum.
              </AlertDescription>
            </Alert>
          )}

          <div className="bg-card border rounded-lg overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center">
                  <h2 className="text-2xl font-semibold">{schedule.name}</h2>
                  <Badge
                    className={cn(
                      'ml-3',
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
                </div>
                <div className="text-sm text-muted-foreground mt-2">
                  <span>
                    Last run:{' '}
                    {schedule.lastRunAt
                      ? format(schedule.lastRunAt, "MMM d, yyyy 'at' h:mm a")
                      : 'Never'}
                  </span>
                  <span className="mx-2">•</span>
                  <span>
                    Next run:{' '}
                    {schedule.nextRunAt
                      ? format(schedule.nextRunAt, "MMM d, yyyy 'at' h:mm a")
                      : 'Not scheduled'}
                  </span>
                </div>
              </div>

              <div className="flex gap-2 self-end sm:self-auto">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditModal(true)}
                >
                  <PencilIcon className="h-4 w-4 mr-2" />
                  Edit
                </Button>

                <CreateTaskButton
                  schedule={schedule}
                  onTaskSaved={handleUpdateTask}
                />
              </div>
            </div>

            {/* Cron details */}
            <div className="hidden sm:grid grid-cols-5 gap-4 p-6">
              <ScheduleCronBox title="Minute" value={schedule.cron.minute} />
              <ScheduleCronBox title="Hour" value={schedule.cron.hour} />
              <ScheduleCronBox
                title="Day (Month)"
                value={schedule.cron.dayOfMonth}
              />
              <ScheduleCronBox title="Month" value={schedule.cron.month} />
              <ScheduleCronBox
                title="Day (Week)"
                value={schedule.cron.dayOfWeek}
              />
            </div>
            
            {/* Human-readable schedule description */}
            <div className="p-4 bg-muted/30">
              <ScheduleCronBox 
                title="Schedule runs" 
                value="" 
                showDescription={true} 
                allValues={schedule.cron} 
              />
            </div>

            {/* Mobile cron details */}
            <div className="sm:hidden p-4">
              <ScheduleCronBox
                className="mb-2"
                title="Minute"
                value={schedule.cron.minute}
              />
              <ScheduleCronBox
                className="mb-2"
                title="Hour"
                value={schedule.cron.hour}
              />
              <ScheduleCronBox
                className="mb-2"
                title="Day (Month)"
                value={schedule.cron.dayOfMonth}
              />
              <ScheduleCronBox
                className="mb-2"
                title="Month"
                value={schedule.cron.month}
              />
              <ScheduleCronBox
                title="Day (Week)"
                value={schedule.cron.dayOfWeek}
              />
            </div>

            {/* Tasks */}
            <div className="border-t">
              {schedule.tasks.length > 0 ? (
                <div>
                  {schedule.tasks
                    .sort((a, b) => a.sequenceId - b.sequenceId)
                    .map((task) => (
                      <ScheduleTaskRow
                        key={task.id}
                        task={task}
                        schedule={schedule}
                        onTaskUpdated={handleUpdateTask}
                      />
                    ))}
                </div>
              ) : (
                <div className="p-6 text-center text-muted-foreground">
                  No tasks have been created for this schedule yet.
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex justify-end gap-3">
            <Button
              variant="destructive"
              onClick={() => setShowDeleteDialog(true)}
              disabled={isDeleting}
            >
              <TrashIcon className="h-4 w-4 mr-2" />
              Delete Schedule
            </Button>

            {schedule.tasks.length > 0 && (
              <Button
                onClick={handleRunSchedule}
                disabled={isExecuting || schedule.isProcessing}
              >
                <PlayIcon className="h-4 w-4 mr-2" />
                Run Now
              </Button>
            )}
          </div>

          {/* Edit Modal */}
          <ScheduleModal
            schedule={schedule}
            open={showEditModal}
            onOpenChange={setShowEditModal}
            onScheduleSaved={handleUpdateSchedule}
          />

          {/* Delete Confirmation */}
          <AlertDialog
            open={showDeleteDialog}
            onOpenChange={setShowDeleteDialog}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Schedule</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete this schedule? All tasks will
                  be removed and any running processes will be terminated.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={handleDeleteSchedule}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  )
}
 