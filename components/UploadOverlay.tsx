'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload,
  CheckCircle2,
  X,
  ChevronDown,
  ChevronUp,
  FileIcon,
  Loader2,
} from 'lucide-react'
import { useFilesStore, formatFileSize } from '@/stores/filesStore'
import { cn } from '@/lib/utils'

function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s'
  if (bytesPerSecond < 1024) return `${bytesPerSecond.toFixed(0)} B/s`
  if (bytesPerSecond < 1024 * 1024) return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`
  return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

function ProgressRing({ progress, size = 20 }: { progress: number; size?: number }) {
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

type Tab = 'in-progress' | 'completed'

export default function UploadOverlay() {
  const [activeTab, setActiveTab] = useState<Tab>('in-progress')
  const {
    uploads,
    completedUploads,
    uploadOverlayMinimized,
    uploadOverlayVisible,
    setUploadOverlayMinimized,
    setUploadOverlayVisible,
    cancelFileUpload,
    clearCompletedUploads,
  } = useFilesStore()

  const uploadsList = useMemo(() => Object.entries(uploads), [uploads])
  const hasActiveUploads = uploadsList.length > 0
  const hasCompletedUploads = completedUploads.length > 0
  const hasAnyUploads = hasActiveUploads || hasCompletedUploads

  // Calculate totals
  const totals = useMemo(() => {
    const totalBytes = uploadsList.reduce((acc, [, u]) => acc + u.total, 0)
    const loadedBytes = uploadsList.reduce((acc, [, u]) => acc + u.loaded, 0)
    const totalSpeed = uploadsList.reduce((acc, [, u]) => acc + u.speed, 0)
    const progress = totalBytes > 0 ? (loadedBytes / totalBytes) * 100 : 0
    return { totalBytes, loadedBytes, totalSpeed, progress }
  }, [uploadsList])

  // Auto-switch to completed tab when all uploads finish
  useMemo(() => {
    if (!hasActiveUploads && hasCompletedUploads && activeTab === 'in-progress') {
      // Small delay to show completion
      const timer = setTimeout(() => setActiveTab('completed'), 500)
      return () => clearTimeout(timer)
    }
  }, [hasActiveUploads, hasCompletedUploads, activeTab])

  // Don't render if nothing to show
  if (!uploadOverlayVisible && !hasAnyUploads) {
    return null
  }

  // Show overlay if there are uploads, even if visibility is false
  const shouldShow = hasAnyUploads || uploadOverlayVisible

  if (!shouldShow) return null

  // Minimized view - just a small pill
  if (uploadOverlayMinimized) {
    return (
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-4 right-4 z-50"
      >
        <button
          onClick={() => setUploadOverlayMinimized(false)}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-full shadow-lg border transition-all',
            'bg-background/95 backdrop-blur-sm hover:bg-background',
            hasActiveUploads ? 'border-blue-500/50' : 'border-border'
          )}
        >
          {hasActiveUploads ? (
            <>
              <ProgressRing progress={totals.progress} size={18} />
              <span className="text-sm font-medium">
                {uploadsList.length} uploading
              </span>
              <span className="text-xs text-muted-foreground">
                {formatSpeed(totals.totalSpeed)}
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
    )
  }

  // Full overlay view
  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-4 right-4 z-50 w-[380px] max-w-[calc(100vw-2rem)]"
    >
      <div className="bg-background/95 backdrop-blur-sm border rounded-lg shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-blue-500/10 rounded-md">
              <Upload className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">File Uploads</h3>
              {hasActiveUploads && (
                <p className="text-xs text-muted-foreground">
                  {formatSpeed(totals.totalSpeed)} • {Math.round(totals.progress)}%
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setUploadOverlayMinimized(true)}
              className="p-1.5 rounded-md hover:bg-muted transition-colors"
              title="Minimize"
            >
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            </button>
            {!hasActiveUploads && (
              <button
                onClick={() => {
                  setUploadOverlayVisible(false)
                  clearCompletedUploads()
                }}
                className="p-1.5 rounded-md hover:bg-muted transition-colors"
                title="Close"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b">
          <button
            onClick={() => setActiveTab('in-progress')}
            className={cn(
              'flex-1 px-4 py-2 text-sm font-medium transition-colors relative',
              activeTab === 'in-progress'
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            In Progress
            {hasActiveUploads && (
              <span className="ml-1.5 px-1.5 py-0.5 text-xs rounded-full bg-blue-500/10 text-blue-500">
                {uploadsList.length}
              </span>
            )}
            {activeTab === 'in-progress' && (
              <motion.div
                layoutId="tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={cn(
              'flex-1 px-4 py-2 text-sm font-medium transition-colors relative',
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
            {activeTab === 'completed' && (
              <motion.div
                layoutId="tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-green-500"
              />
            )}
          </button>
        </div>

        {/* Content */}
        <div className="max-h-[300px] overflow-y-auto">
          <AnimatePresence mode="wait">
            {activeTab === 'in-progress' ? (
              <motion.div
                key="in-progress"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.15 }}
              >
                {uploadsList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Upload className="w-8 h-8 mb-2 opacity-50" />
                    <p className="text-sm">No uploads in progress</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {uploadsList.map(([name, upload]) => {
                      const progress = (upload.loaded / upload.total) * 100
                      return (
                        <div
                          key={name}
                          className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
                        >
                          <div className="relative flex-shrink-0">
                            <ProgressRing progress={progress} size={32} />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-[9px] font-medium">
                                {Math.round(progress)}%
                              </span>
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate" title={name}>
                              {name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(upload.loaded)} / {formatFileSize(upload.total)}
                              <span className="mx-1.5">•</span>
                              {formatSpeed(upload.speed)}
                            </p>
                          </div>
                          <button
                            onClick={() => cancelFileUpload(name)}
                            className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-destructive/10 transition-all"
                            title="Cancel upload"
                          >
                            <X className="w-4 h-4 text-destructive" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </motion.div>
            ) : (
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
                    <p className="text-sm">No completed uploads</p>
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
                            <p className="text-sm font-medium truncate" title={upload.name}>
                              {upload.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(upload.size)}
                              <span className="mx-1.5">•</span>
                              {formatTimeAgo(upload.completedAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="p-3 border-t bg-muted/20">
                      <button
                        onClick={clearCompletedUploads}
                        className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Clear completed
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
          <div className="h-1 bg-muted">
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
  )
}
