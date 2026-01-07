'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { KopiaTask } from '@/api/kopia'
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatNumber,
  calculateProgress,
  getTaskKindLabel,
  getTaskStatusColor,
} from './utils'
import {
  Clock,
  HardDrive,
  Files,
  FolderOpen,
  Upload,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react'

interface KopiaTaskDetailsDialogProps {
  task: KopiaTask | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function KopiaTaskDetailsDialog({
  task,
  open,
  onOpenChange,
}: KopiaTaskDetailsDialogProps) {
  if (!task) return null

  const counters = task.counters
  const isRunning = task.status === 'RUNNING'
  const isRestore = task.kind === 'Restore'

  // Calculate progress
  const estimatedBytes = counters.estimated_bytes || 0
  const processedBytes = isRestore
    ? counters.restored_total_file_size || 0
    : counters.processed_bytes
  const progress = calculateProgress(processedBytes, estimatedBytes)

  const getStatusIcon = () => {
    switch (task.status) {
      case 'RUNNING':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
      case 'SUCCESS':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />
      case 'FAILED':
        return <XCircle className="h-5 w-5 text-red-500" />
      case 'CANCELLED':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />
      default:
        return null
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getStatusIcon()}
            <span>{getTaskKindLabel(task.kind)} Task Details</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status & Progress */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Status</span>
              <Badge
                variant={
                  task.status === 'SUCCESS'
                    ? 'default'
                    : task.status === 'RUNNING'
                    ? 'secondary'
                    : task.status === 'FAILED'
                    ? 'destructive'
                    : 'outline'
                }
              >
                {task.status}
              </Badge>
            </div>

            {(isRunning || estimatedBytes > 0) && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">{progress.toFixed(1)}%</span>
                </div>
                <Progress value={progress} className="h-2" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{formatBytes(processedBytes)}</span>
                  <span>{formatBytes(estimatedBytes)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Timing */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                Started
              </div>
              <p className="text-sm font-medium">{formatDate(task.start_time)}</p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                {task.end_time ? 'Ended' : 'Duration'}
              </div>
              <p className="text-sm font-medium">
                {task.end_time
                  ? formatDate(task.end_time)
                  : formatDuration(task.start_time)}
              </p>
            </div>
          </div>

          {/* Counters */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-sm">Counters</h4>
            
            <div className="grid grid-cols-2 gap-3">
              {/* Files & Dirs */}
              <div className="flex items-center gap-2">
                <Files className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isRestore ? 'Restored Files' : 'Processed Files'}
                  </p>
                  <p className="font-medium">
                    {formatNumber(isRestore ? (counters.restored_files || 0) : counters.processed_files)}
                    {counters.estimated_files ? ` / ${formatNumber(counters.estimated_files)}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isRestore ? 'Restored Dirs' : 'Cached Files'}
                  </p>
                  <p className="font-medium">
                    {formatNumber(isRestore ? (counters.restored_dirs || 0) : counters.cached_files)}
                  </p>
                </div>
              </div>

              {/* Bytes */}
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isRestore ? 'Restored Size' : 'Processed Size'}
                  </p>
                  <p className="font-medium">
                    {formatBytes(isRestore ? (counters.restored_total_file_size || 0) : counters.processed_bytes)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">
                    {isRestore ? 'Skipped Files' : 'Uploaded'}
                  </p>
                  <p className="font-medium">
                    {isRestore 
                      ? formatNumber(counters.skipped_files || 0)
                      : formatBytes(counters.uploaded_bytes)
                    }
                  </p>
                </div>
              </div>

              {/* Hashed (for backups) */}
              {!isRestore && (
                <>
                  <div className="flex items-center gap-2">
                    <HardDrive className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Hashed Files</p>
                      <p className="font-medium">{formatNumber(counters.hashed_files)}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <HardDrive className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Cached Bytes</p>
                      <p className="font-medium">{formatBytes(counters.cached_bytes)}</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Errors */}
            {counters.errors > 0 && (
              <div className="flex items-center gap-2 pt-2 border-t">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <span className="text-sm text-red-500">
                  {counters.errors} error{counters.errors !== 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>

          {/* Description (truncated path) */}
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Description</p>
            <p className="text-sm font-mono text-xs break-all bg-muted/50 p-2 rounded">
              {task.description}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

