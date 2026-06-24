'use client'

import { useState, useMemo, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  CheckCircle2,
  X,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { useFilesStore, formatFileSize } from '@/stores/filesStore'
import { useShallow } from 'zustand/react/shallow'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

// Maximum number of items to display at once to prevent performance issues
const MAX_VISIBLE_ITEMS = 100

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s'
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`
  if (bytesPerSecond < 1024 * 1024)
    return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`
  return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

function ProgressRing({
  progress,
  size = 20,
}: {
  progress: number
  size?: number
}) {
  const strokeWidth = 2.5
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dash = (progress / 100) * circumference

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-muted-foreground/20"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeDasharray={`${dash} ${circumference - dash}`}
        strokeLinecap="round"
        className="text-blue-500 transition-all duration-300"
      />
    </svg>
  )
}

type Tab = 'in-progress' | 'completed' | 'failed'

export default function UploadOverlay({
  forceShow = false,
}: {
  forceShow?: boolean
}) {
  const pathname = usePathname()
  const [activeTab, setActiveTab] = useState<Tab>('in-progress')

  // Use useShallow for stable references to prevent unnecessary re-renders
  const {
    uploads,
    completedUploads,
    failedUploads,
    uploadOverlayMinimized,
    uploadOverlayVisible,
    setUploadOverlayMinimized,
    setUploadOverlayVisible,
    cancelFileUpload,
    clearCompletedUploads,
    clearFailedUploads,
    removeFailedUpload,
  } = useFilesStore(
    useShallow((state) => ({
      uploads: state.uploads,
      completedUploads: state.completedUploads,
      failedUploads: state.failedUploads,
      uploadOverlayMinimized: state.uploadOverlayMinimized,
      uploadOverlayVisible: state.uploadOverlayVisible,
      setUploadOverlayMinimized: state.setUploadOverlayMinimized,
      setUploadOverlayVisible: state.setUploadOverlayVisible,
      cancelFileUpload: state.cancelFileUpload,
      clearCompletedUploads: state.clearCompletedUploads,
      clearFailedUploads: state.clearFailedUploads,
      removeFailedUpload: state.removeFailedUpload,
    }))
  )

  // Throttle uploads list updates to prevent excessive re-renders
  const uploadsList = useMemo(() => Object.entries(uploads), [uploads])
  const totalUploadsCount = uploadsList.length
  const hasActiveUploads = totalUploadsCount > 0
  const hasCompletedUploads = completedUploads.length > 0
  const hasFailedUploads = failedUploads.length > 0
  const hasAnyUploads =
    hasActiveUploads || hasCompletedUploads || hasFailedUploads

  // Track previous active uploads state to detect when all uploads finish
  const prevHasActiveUploads = useRef(hasActiveUploads)

  useEffect(() => {
    // If we had active uploads before but now we don't, switch to completed tab
    if (
      prevHasActiveUploads.current &&
      !hasActiveUploads &&
      hasCompletedUploads
    ) {
      setActiveTab('completed')
    }
    prevHasActiveUploads.current = hasActiveUploads
  }, [hasActiveUploads, hasCompletedUploads])

  // Limit visible items to prevent performance issues with large uploads
  const visibleUploads = useMemo(
    () => uploadsList.slice(0, MAX_VISIBLE_ITEMS),
    [uploadsList]
  )
  const hiddenUploadsCount = Math.max(0, totalUploadsCount - MAX_VISIBLE_ITEMS)

  // Calculate totals from ALL uploads (not just visible ones)
  const totals = useMemo(() => {
    const totalBytes = uploadsList.reduce((acc, [, u]) => acc + u.total, 0)
    const loadedBytes = uploadsList.reduce((acc, [, u]) => acc + u.loaded, 0)
    const totalSpeed = uploadsList.reduce((acc, [, u]) => acc + u.speed, 0)
    const progress = totalBytes > 0 ? (loadedBytes / totalBytes) * 100 : 0
    return { totalBytes, loadedBytes, totalSpeed, progress }
  }, [uploadsList])

  // Show overlay if there are uploads, even if visibility is false
  const shouldShow = hasAnyUploads || uploadOverlayVisible

  // Handle closing the overlay
  const handleClose = () => {
    setUploadOverlayVisible(false)
    clearCompletedUploads()
    clearFailedUploads()
  }

  // The VSCode page renders its own theme-matched copy of this overlay.
  if (!forceShow && pathname?.includes('/vscode')) return null

  return (
    <AnimatePresence mode="wait">
      {/* Minimized view - just a small pill */}
      {shouldShow && uploadOverlayMinimized && (
        <motion.div
          key="minimized"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed bottom-4 right-4 z-50"
        >
          <button
            onClick={() => setUploadOverlayMinimized(false)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-full shadow-lg border transition-all cursor-pointer',
              'bg-background/95 backdrop-blur-sm hover:bg-background',
              hasActiveUploads
                ? 'border-blue-500/50'
                : hasFailedUploads
                ? 'border-red-500/50'
                : 'border-border'
            )}
          >
            {hasActiveUploads ? (
              <>
                <ProgressRing progress={totals.progress} size={18} />
                <span className="text-sm font-medium">
                  {totalUploadsCount} uploading
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatSpeed(totals.totalSpeed)}
                </span>
              </>
            ) : hasFailedUploads ? (
              <>
                <AlertCircle className="w-4 h-4 text-red-500" />
                <span className="text-sm font-medium">
                  {failedUploads.length} failed
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-500" />
                <span className="text-sm font-medium">
                  {completedUploads.length} completed
                </span>
              </>
            )}
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          </button>
        </motion.div>
      )}

      {/* Full overlay view */}
      {shouldShow && !uploadOverlayMinimized && (
        <motion.div
          key="expanded"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          transition={{ duration: 0.05 }}
          className="fixed bottom-4 right-4 z-50 w-[400px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-2rem)]"
        >
          <div className="bg-background/95 backdrop-blur-sm border rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[inherit]">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-blue-500/10 rounded-md">
                  <Upload className="w-4 h-4 text-blue-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">File Uploads</h3>
                  {hasActiveUploads && (
                    <div className="text-xs text-muted-foreground">
                      {formatSpeed(totals.totalSpeed)} •{' '}
                      {Math.round(totals.progress)}%
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setUploadOverlayMinimized(true)}
                  className="p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                  title="Minimize"
                >
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </button>
                {!hasActiveUploads && (
                  <button
                    onClick={handleClose}
                    className="p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                )}
              </div>
            </div>

            {/* Tabs - horizontal scroll on mobile */}
            <div className="flex border-b overflow-x-auto shrink-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              <button
                onClick={() => setActiveTab('in-progress')}
                className={cn(
                  'flex-1 min-w-fit px-3 py-2 text-sm font-medium transition-colors relative cursor-pointer whitespace-nowrap',
                  activeTab === 'in-progress'
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                In Progress
                {hasActiveUploads && (
                  <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-blue-500/10 text-blue-500">
                    {totalUploadsCount}
                  </span>
                )}
                <div
                  className={cn(
                    'absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 transition-opacity duration-10',
                    activeTab === 'in-progress' ? 'opacity-100' : 'opacity-0'
                  )}
                />
              </button>
              <button
                onClick={() => setActiveTab('completed')}
                className={cn(
                  'flex-1 min-w-fit px-3 py-2 text-sm font-medium transition-colors relative cursor-pointer whitespace-nowrap',
                  activeTab === 'completed'
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Completed
                {hasCompletedUploads && (
                  <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-green-500/10 text-green-500">
                    {completedUploads.length}
                  </span>
                )}
                <div
                  className={cn(
                    'absolute bottom-0 left-0 right-0 h-0.5 bg-green-500 transition-opacity duration-10',
                    activeTab === 'completed' ? 'opacity-100' : 'opacity-0'
                  )}
                />
              </button>
              <button
                onClick={() => setActiveTab('failed')}
                className={cn(
                  'flex-1 min-w-fit px-3 py-2 text-sm font-medium transition-colors relative cursor-pointer whitespace-nowrap',
                  activeTab === 'failed'
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Failed
                {hasFailedUploads && (
                  <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-red-500/10 text-red-500">
                    {failedUploads.length}
                  </span>
                )}
                <div
                  className={cn(
                    'absolute bottom-0 left-0 right-0 h-0.5 bg-red-500 transition-opacity duration-10',
                    activeTab === 'failed' ? 'opacity-100' : 'opacity-0'
                  )}
                />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 min-h-0 max-h-[300px] overflow-y-auto">
              <AnimatePresence mode="wait">
                {activeTab === 'in-progress' && (
                  <motion.div
                    key="in-progress"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.15 }}
                  >
                    {totalUploadsCount === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                        <Upload className="w-8 h-8 mb-2 opacity-50" />
                        <span className="text-sm">No uploads in progress</span>
                      </div>
                    ) : (
                      <div className="divide-y">
                        {visibleUploads.map(([name, upload]) => {
                          const progress = (upload.loaded / upload.total) * 100
                          const isPreparing = upload.status === 'preparing'
                          return (
                            <div
                              key={name}
                              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
                            >
                              <div className="relative flex-shrink-0">
                                {isPreparing ? (
                                  <div className="w-8 h-8 flex items-center justify-center">
                                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                                  </div>
                                ) : (
                                  <>
                                    <ProgressRing
                                      progress={progress}
                                      size={32}
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center">
                                      <span className="text-[9px] font-medium">
                                        {Math.round(progress)}%
                                      </span>
                                    </div>
                                  </>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div
                                  className="text-sm font-medium truncate"
                                  title={name}
                                >
                                  {name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {isPreparing ? (
                                    <span className="text-amber-500">
                                      Preparing...
                                    </span>
                                  ) : (
                                    <>
                                      {formatFileSize(upload.loaded)} /{' '}
                                      {formatFileSize(upload.total)}
                                      <span className="mx-1.5">•</span>
                                      {formatSpeed(upload.speed)}
                                    </>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => cancelFileUpload(name)}
                                className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-destructive/10 transition-all cursor-pointer"
                                title="Cancel upload"
                              >
                                <X className="w-4 h-4 text-destructive" />
                              </button>
                            </div>
                          )
                        })}
                        {hiddenUploadsCount > 0 && (
                          <div className="px-4 py-3 text-center text-xs text-muted-foreground bg-muted/20">
                            +{hiddenUploadsCount.toLocaleString()} more files
                            uploading...
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === 'completed' && (
                  <motion.div
                    key="completed"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.15 }}
                  >
                    {completedUploads.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                        <CheckCircle2 className="w-8 h-8 mb-2 opacity-50" />
                        <span className="text-sm">No completed uploads</span>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y">
                          {completedUploads.map((upload, idx) => (
                            <div
                              key={`${upload.name}-${idx}`}
                              className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors"
                            >
                              <div className="flex-shrink-0 p-1.5 bg-green-500/10 rounded-md">
                                <CheckCircle2 className="w-4 h-4 text-green-500" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div
                                  className="text-sm font-medium truncate"
                                  title={upload.name}
                                >
                                  {upload.name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {formatFileSize(upload.size)}
                                  <span className="mx-1.5">•</span>
                                  {formatTimeAgo(upload.completedAt)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="p-3 border-t bg-muted/20">
                          <button
                            onClick={clearCompletedUploads}
                            className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          >
                            Clear completed
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                )}

                {activeTab === 'failed' && (
                  <motion.div
                    key="failed"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.15 }}
                  >
                    {failedUploads.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                        <AlertCircle className="w-8 h-8 mb-2 opacity-50" />
                        <span className="text-sm">No failed uploads</span>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y">
                          {failedUploads.map((upload, idx) => (
                            <div
                              key={`${upload.name}-${idx}`}
                              className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
                            >
                              <div className="flex-shrink-0 p-1.5 bg-red-500/10 rounded-md mt-0.5">
                                <AlertCircle className="w-4 h-4 text-red-500" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div
                                  className="text-sm font-medium truncate"
                                  title={upload.name}
                                >
                                  {upload.name}
                                </div>
                                <div
                                  className="text-xs text-red-500/80 line-clamp-2"
                                  title={upload.error}
                                >
                                  {upload.error}
                                </div>
                                <div className="text-xs text-muted-foreground mt-0.5">
                                  {formatFileSize(upload.size)}
                                  <span className="mx-1.5">•</span>
                                  {formatTimeAgo(upload.failedAt)}
                                </div>
                              </div>
                              <button
                                onClick={() => removeFailedUpload(upload.name)}
                                className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-muted transition-all cursor-pointer"
                                title="Dismiss"
                              >
                                <X className="w-4 h-4 text-muted-foreground" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="p-3 border-t bg-muted/20">
                          <button
                            onClick={clearFailedUploads}
                            className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          >
                            Clear failed
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Overall progress bar when uploading */}
            {hasActiveUploads && (
              <div className="h-1 bg-muted shrink-0">
                <motion.div
                  className="h-full bg-blue-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${totals.progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
