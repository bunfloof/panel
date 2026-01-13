'use client'

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CloudUploadIcon, XIcon } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useFilesStore } from '@/stores/filesStore'

function UploadProgressRing({
  progress,
  className,
}: {
  progress: number
  className?: string
}) {
  // Calculate the circle properties
  const size = 32
  const strokeWidth = 3
  const radius = size / 2 - strokeWidth / 2
  const circumference = 2 * Math.PI * radius
  const dash = (progress / 100) * circumference
  const gap = circumference - dash

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className}>
      {/* Background circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="opacity-25"
      />

      {/* Progress circle */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeDasharray={`${dash} ${gap}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className="transition-all duration-300 text-primary"
      />
    </svg>
  )
}

function FileUploadList({ onClose }: { onClose: () => void }) {
  const { uploads, clearFileUploads, cancelFileUpload } = useFilesStore()

  const uploadsList = Object.entries(uploads).sort(([a], [b]) =>
    a.localeCompare(b)
  )

  return (
    <div className="space-y-2 mt-6">
      {uploadsList.map(([name, file]) => (
        <div
          key={name}
          className="flex items-center space-x-3 bg-muted p-3 rounded"
        >
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <div className="flex-shrink-0">
                  <UploadProgressRing
                    progress={(file.loaded / file.total) * 100}
                    className="w-6 h-6 text-muted-foreground/30"
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="left">
                {Math.floor((file.loaded / file.total) * 100)}%
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <code className="flex-1 truncate bg-muted-foreground/10 px-2 py-1 rounded text-foreground">
            {name}
          </code>

          <button
            onClick={() => cancelFileUpload(name)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>
      ))}

      <DialogFooter>
        <Button variant="destructive" onClick={clearFileUploads}>
          Cancel Uploads
        </Button>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </div>
  )
}

export default function FileManagerStatus() {
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)
  const { uploads } = useFilesStore()

  const uploadCount = Object.keys(uploads).length

  // Calculate progress
  const progress = {
    uploaded: Object.values(uploads).reduce(
      (count, file) => count + file.loaded,
      0
    ),
    total: Object.values(uploads).reduce(
      (count, file) => count + file.total,
      0
    ),
  }

  // Close the dialog when all uploads are complete
  useEffect(() => {
    if (uploadCount === 0) {
      setIsUploadDialogOpen(false)
    }
  }, [uploadCount])

  if (uploadCount === 0) {
    return null
  }

  return (
    <>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="flex items-center justify-center w-10 h-10 relative"
              onClick={() => setIsUploadDialogOpen(true)}
            >
              <UploadProgressRing
                progress={(progress.uploaded / progress.total) * 100}
                className="w-8 h-8 text-muted-foreground/30"
              />
              <CloudUploadIcon className="h-3 absolute mx-auto animate-pulse" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            {uploadCount} {uploadCount === 1 ? 'file is' : 'files are'}{' '}
            uploading, click to view
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>File Uploads</DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            The following files are being uploaded to your server.
          </div>
          <FileUploadList onClose={() => setIsUploadDialogOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
