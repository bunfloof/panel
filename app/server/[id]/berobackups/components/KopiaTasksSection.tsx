'use client'

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  MutableRefObject,
} from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { getTasks, cancelTask, KopiaTask } from '@/api/kopia'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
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
import {
  Loader2,
  ChevronDown,
  ChevronRight,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Clock,
  Activity,
} from 'lucide-react'
import { toast } from 'sonner'
import { KopiaTaskDetailsDialog } from './KopiaTaskDetailsDialog'
import {
  formatBytes,
  formatDuration,
  calculateProgress,
  getTaskKindLabel,
} from './utils'

interface KopiaTasksSectionProps {
  onTaskComplete?: () => void
  refreshRef?: MutableRefObject<(() => void) | null>
}

export function KopiaTasksSection({
  onTaskComplete,
  refreshRef,
}: KopiaTasksSectionProps) {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [tasks, setTasks] = useState<KopiaTask[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [expandedFinished, setExpandedFinished] = useState(false)
  const [cancellingTaskId, setCancellingTaskId] = useState<string | null>(null)
  const [taskToCancel, setTaskToCancel] = useState<KopiaTask | null>(null)
  const [selectedTask, setSelectedTask] = useState<KopiaTask | null>(null)
  const [showTaskDetails, setShowTaskDetails] = useState(false)

  // Use ref to track previous running task IDs without causing re-renders
  const previousRunningIdsRef = useRef<Set<string>>(new Set())

  const fetchTasks = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    try {
      const data = await getTasks(server.uuid, user.token)
      setTasks(data)

      // Check if any previously running tasks have completed
      const currentRunningIds = new Set(
        data.filter((t) => t.status === 'RUNNING').map((t) => t.id)
      )

      // Find tasks that were running but are no longer running
      const completedTasks = [...previousRunningIdsRef.current].filter(
        (id) => !currentRunningIds.has(id)
      )

      if (completedTasks.length > 0 && onTaskComplete) {
        onTaskComplete()
      }

      previousRunningIdsRef.current = currentRunningIds
      setIsLoading(false)
    } catch (error) {
      console.error('Failed to fetch tasks:', error)
      setIsLoading(false)
    }
  }, [server?.uuid, user?.token, onTaskComplete])

  // Expose fetchTasks to parent via ref
  useEffect(() => {
    if (refreshRef) {
      refreshRef.current = fetchTasks
    }
    return () => {
      if (refreshRef) {
        refreshRef.current = null
      }
    }
  }, [refreshRef, fetchTasks])

  // Initial fetch and polling
  useEffect(() => {
    fetchTasks()

    const interval = setInterval(fetchTasks, 8000)
    return () => clearInterval(interval)
  }, [fetchTasks])

  const handleCancelTask = async () => {
    if (!server?.uuid || !user?.token || !taskToCancel) return

    setCancellingTaskId(taskToCancel.id)
    try {
      await cancelTask(server.uuid, taskToCancel.id, user.token)
      toast.success('Task cancelled successfully')
      fetchTasks()
    } catch (error) {
      console.error('Failed to cancel task:', error)
      toast.error('Failed to cancel task')
    } finally {
      setCancellingTaskId(null)
      setTaskToCancel(null)
    }
  }

  const openTaskDetails = (task: KopiaTask) => {
    setSelectedTask(task)
    setShowTaskDetails(true)
  }

  // Keep selectedTask in sync with the latest task data from polling
  useEffect(() => {
    if (selectedTask && showTaskDetails) {
      const updatedTask = tasks.find((t) => t.id === selectedTask.id)
      if (updatedTask) {
        setSelectedTask(updatedTask)
      }
    }
  }, [tasks, selectedTask?.id, showTaskDetails])

  // Separate running and finished tasks
  const runningTasks = tasks.filter((t) => t.status === 'RUNNING')
  const finishedTasks = tasks.filter((t) => t.status !== 'RUNNING')

  if (isLoading && tasks.length === 0) {
    return null
  }

  if (tasks.length === 0) {
    return null
  }

  return (
    <div className="space-y-4">
      {/* Running Tasks */}
      {runningTasks.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Activity className="h-4 w-4 text-blue-500 animate-pulse" />
            <span>Running Tasks ({runningTasks.length})</span>
          </div>

          {runningTasks.map((task) => {
            const estimatedBytes = task.counters?.estimated_bytes || 0
            const processedBytes =
              task.kind === 'Restore'
                ? task.counters?.restored_total_file_size || 0
                : task.counters?.processed_bytes || 0
            const progress = calculateProgress(processedBytes, estimatedBytes)

            return (
              <div
                key={task.id}
                className="bg-card border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => openTaskDetails(task)}
                    className="flex items-center gap-2 hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                    <span className="font-medium">
                      {getTaskKindLabel(task.kind)}
                    </span>
                    <Badge variant="secondary" className="text-xs">
                      {task.status}
                    </Badge>
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(task.start_time)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setTaskToCancel(task)}
                      disabled={cancellingTaskId === task.id}
                      className="h-7 px-2 text-destructive hover:text-destructive"
                    >
                      {cancellingTaskId === task.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>
                      {formatBytes(processedBytes)}
                      {estimatedBytes > 0 &&
                        ` / ${formatBytes(estimatedBytes)}`}
                    </span>
                    <span>{progress.toFixed(1)}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </div>

                {/* Quick Stats */}
                <div className="flex gap-4 text-xs text-muted-foreground">
                  <span>
                    Files:{' '}
                    {(task.counters?.processed_files ?? 0).toLocaleString()}
                    {task.counters?.estimated_files
                      ? ` / ${task.counters.estimated_files.toLocaleString()}`
                      : ''}
                  </span>
                  {(task.counters?.errors ?? 0) > 0 && (
                    <span className="text-red-500">
                      Errors: {task.counters?.errors}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Finished Tasks (Collapsible) */}
      {finishedTasks.length > 0 && (
        <Collapsible open={expandedFinished} onOpenChange={setExpandedFinished}>
          <CollapsibleTrigger className="group flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-2 px-3 -mx-3 rounded-lg hover:bg-muted/50">
            <div className="flex items-center justify-center w-5 h-5 rounded bg-muted group-hover:bg-muted-foreground/10 transition-colors">
              <ChevronRight
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  expandedFinished ? 'rotate-90' : ''
                }`}
              />
            </div>
            <CheckCircle2 className="h-4 w-4 text-green-500/70" />
            <span className="font-medium cursor-pointer">Completed Tasks</span>
            <Badge variant="secondary" className="text-xs ml-1">
              {finishedTasks.length}
            </Badge>
          </CollapsibleTrigger>

          <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-up-2 data-[state=open]:slide-down-2 duration-200">
            <div className="space-y-2 pt-3 pl-7">
              {finishedTasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => openTaskDetails(task)}
                  className="w-full bg-muted/30 border border-transparent hover:border-border rounded-lg p-3 flex items-center justify-between hover:bg-muted/50 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {task.status === 'SUCCESS' ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : task.status === 'FAILED' ? (
                      <XCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-yellow-500" />
                    )}
                    <span className="text-sm font-medium">
                      {getTaskKindLabel(task.kind)}
                    </span>
                    <Badge
                      variant={
                        task.status === 'SUCCESS'
                          ? 'default'
                          : task.status === 'FAILED'
                          ? 'destructive'
                          : 'outline'
                      }
                      className="text-xs"
                    >
                      {task.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      {formatBytes(task.counters?.processed_bytes ?? 0)}
                    </span>
                    <span>
                      {formatDuration(task.start_time, task.end_time)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* Cancel Confirmation Dialog */}
      <AlertDialog
        open={!!taskToCancel}
        onOpenChange={(open) => !open && setTaskToCancel(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this{' '}
              {taskToCancel?.kind.toLowerCase()} task? This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Running</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelTask}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancel Task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Task Details Dialog */}
      <KopiaTaskDetailsDialog
        task={selectedTask}
        open={showTaskDetails}
        onOpenChange={setShowTaskDetails}
      />
    </div>
  )
}
