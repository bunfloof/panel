'use client'

import { useState } from 'react'
import { Schedule, Task } from '@/api/server/schedules/getServerSchedules'
import { PencilIcon, PlayIcon, Trash2Icon, ArrowDownIcon, ClockIcon, CodeIcon, PowerIcon, ArchiveIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TaskModal } from './TaskModal'
import { deleteScheduleTask } from '@/api/server/schedules'
import { toast } from 'sonner'
import { useServerStore } from '@/stores/serverStore'
import { Badge } from '@/components/ui/badge'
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

interface ScheduleTaskRowProps {
  schedule: Schedule
  task: Task
  onTaskUpdated: (schedule: Schedule) => void
}

export function ScheduleTaskRow({ schedule, task, onTaskUpdated }: ScheduleTaskRowProps) {
  const { server } = useServerStore()
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const getActionDetails = (): [string, React.ReactNode] => {
    switch (task.action) {
      case 'command':
        return ['Send Command', <CodeIcon key="icon" className="h-5 w-5" />]
      case 'power':
        return ['Send Power Action', <PowerIcon key="icon" className="h-5 w-5" />]
      case 'backup':
        return ['Create Backup', <ArchiveIcon key="icon" className="h-5 w-5" />]
      default:
        return ['Unknown Action', <CodeIcon key="icon" className="h-5 w-5" />]
    }
  }

  const handleDeleteTask = async () => {
    if (!server) return

    setIsDeleting(true)
    try {
      await deleteScheduleTask(server.uuid, schedule.id, task.id)
      
      // Update the schedule in the parent component
      const updatedSchedule = {
        ...schedule,
        tasks: schedule.tasks.filter(t => t.id !== task.id)
      }
      
      onTaskUpdated(updatedSchedule)
      toast.success('Task deleted successfully')
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete task')
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const [actionTitle, actionIcon] = getActionDetails()

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center border-b p-4 sm:p-6 last:border-0">
      <div className="hidden sm:flex items-center justify-center bg-primary/10 p-2 rounded-full">
        {actionIcon}
      </div>
      
      <div className="flex-grow sm:ml-4 w-full sm:w-auto">
        <div className="flex items-center">
          <div className="sm:hidden mr-2">{actionIcon}</div>
          <h4 className="font-medium text-sm">{actionTitle}</h4>
        </div>
        
        {task.payload && (
          <div className="mt-2">
            {task.action === 'backup' && (
              <p className="text-xs text-muted-foreground mb-1">Ignoring files & folders:</p>
            )}
            <div className="font-mono bg-muted p-2 rounded text-sm break-all whitespace-pre-wrap">
              {task.payload}
            </div>
          </div>
        )}
      </div>
      
      <div className="flex items-center gap-2 mt-4 sm:mt-0 sm:ml-4">
        {task.continueOnFailure && (
          <Badge variant="outline" className="flex items-center gap-1 bg-yellow-500/10">
            <ArrowDownIcon className="h-3 w-3" />
            Continues on Failure
          </Badge>
        )}
        
        {task.sequenceId > 1 && task.timeOffset > 0 && (
          <Badge variant="outline" className="flex items-center gap-1">
            <ClockIcon className="h-3 w-3" />
            {task.timeOffset}s later
          </Badge>
        )}
      </div>
      
      <div className="flex gap-1 ml-auto mt-4 sm:mt-0 sm:ml-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setShowEditModal(true)}
        >
          <PencilIcon className="h-4 w-4" />
          <span className="sr-only">Edit task</span>
        </Button>
        
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setShowDeleteDialog(true)}
        >
          <Trash2Icon className="h-4 w-4 text-destructive" />
          <span className="sr-only">Delete task</span>
        </Button>
      </div>
      
      <TaskModal
        schedule={schedule}
        task={task}
        open={showEditModal}
        onOpenChange={setShowEditModal}
        onTaskSaved={onTaskUpdated}
      />
      
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this task? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteTask}
              disabled={isDeleting}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
} 