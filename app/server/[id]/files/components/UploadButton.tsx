'use client'

import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import {
  CloudUploadIcon,
  Upload,
  FolderUp,
  AlertTriangle,
  Terminal,
} from 'lucide-react'
import { useFilesStore } from '@/stores/filesStore'
import { useShallow } from 'zustand/react/shallow'
import { getFileUploadUrl, createDirectory } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import axios from 'axios'
import { toast } from 'sonner'
import { useServerStore } from '@/stores/serverStore'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ChevronDown } from 'lucide-react'

// Threshold for showing the large upload warning
const LARGE_UPLOAD_THRESHOLD = 100

interface UploadButtonProps {
  className?: string
  onUploadComplete?: () => void
}

// Interface for files with their relative path
interface FileWithPath {
  file: File
  path: string // relative path including filename, e.g., "folder/subfolder/file.txt"
}

// Recursively read all files from a FileSystemDirectoryEntry
async function readDirectoryRecursively(
  entry: FileSystemDirectoryEntry,
  basePath: string = ''
): Promise<FileWithPath[]> {
  const files: FileWithPath[] = []
  const reader = entry.createReader()

  // Read all entries in batches (readEntries may not return all at once)
  const readAllEntries = async (): Promise<FileSystemEntry[]> => {
    const entries: FileSystemEntry[] = []
    let batch: FileSystemEntry[]

    do {
      batch = await new Promise((resolve, reject) => {
        reader.readEntries(resolve, reject)
      })
      entries.push(...batch)
    } while (batch.length > 0)

    return entries
  }

  const entries = await readAllEntries()

  for (const childEntry of entries) {
    const childPath = basePath
      ? `${basePath}/${childEntry.name}`
      : childEntry.name

    if (childEntry.isFile) {
      const fileEntry = childEntry as FileSystemFileEntry
      const file = await new Promise<File>((resolve, reject) => {
        fileEntry.file(resolve, reject)
      })
      files.push({ file, path: childPath })
    } else if (childEntry.isDirectory) {
      const dirEntry = childEntry as FileSystemDirectoryEntry
      const subFiles = await readDirectoryRecursively(dirEntry, childPath)
      files.push(...subFiles)
    }
  }

  return files
}

// Extract all files from DataTransfer, handling both files and folders
async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<{ files: FileWithPath[]; hasDirectories: boolean }> {
  const files: FileWithPath[] = []
  let hasDirectories = false

  // IMPORTANT: dataTransfer.items is a live collection that gets cleared after the event.
  // We must collect all entries SYNCHRONOUSLY first before any async operations,
  // otherwise items will be cleared while we're reading directory contents.
  const entries: { entry: FileSystemEntry | null; file: File | null }[] = []

  for (let i = 0; i < dataTransfer.items.length; i++) {
    const item = dataTransfer.items[i]
    if (item.kind !== 'file') continue

    const entry = item.webkitGetAsEntry?.() || null
    const file = item.getAsFile()
    entries.push({ entry, file })
  }

  // Now process entries asynchronously
  for (const { entry, file } of entries) {
    if (entry) {
      if (entry.isDirectory) {
        hasDirectories = true
        const dirFiles = await readDirectoryRecursively(
          entry as FileSystemDirectoryEntry,
          entry.name
        )
        files.push(...dirFiles)
      } else if (entry.isFile) {
        const fileEntry = entry as FileSystemFileEntry
        const fileObj = await new Promise<File>((resolve, reject) => {
          fileEntry.file(resolve, reject)
        })
        files.push({ file: fileObj, path: fileObj.name })
      }
    } else if (file) {
      // Fallback for browsers without webkitGetAsEntry
      files.push({ file, path: file.name })
    }
  }

  return { files, hasDirectories }
}

export default function UploadButton({
  className,
  onUploadComplete,
}: UploadButtonProps) {
  const fileUploadInput = useRef<HTMLInputElement>(null)
  const folderUploadInput = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  // State for large upload warning dialog
  const [showLargeUploadWarning, setShowLargeUploadWarning] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<FileWithPath[]>([])

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  // Use useShallow to prevent re-renders when uploads change
  // Actions are stable, only directory is reactive state
  const {
    directory,
    pushFileUploadsBatch,
    setUploadProgress,
    setUploadStatus,
    markUploadComplete,
    markUploadFailed,
  } = useFilesStore(
    useShallow((state) => ({
      directory: state.directory,
      pushFileUploadsBatch: state.pushFileUploadsBatch,
      setUploadProgress: state.setUploadProgress,
      setUploadStatus: state.setUploadStatus,
      markUploadComplete: state.markUploadComplete,
      markUploadFailed: state.markUploadFailed,
    }))
  )

  // Extract error message from axios error
  const getErrorMessage = useCallback((error: unknown): string => {
    if (axios.isAxiosError(error) && error.response) {
      if (error.response.data?.error) {
        return error.response.data.error
      }
      if (error.response.data?.errors?.length > 0) {
        return error.response.data.errors[0].detail
      }
    }
    return httpErrorToHuman(error)
  }, [])

  // Handle file uploads with path support (for folder uploads)
  // Uses parallel approach: creates directories and uploads files simultaneously
  const uploadFiles = useCallback(
    async (filesWithPaths: FileWithPath[]) => {
      if (filesWithPaths.length === 0) return

      // Cache for directory creation promises (avoid creating same dir multiple times)
      const dirCreationPromises = new Map<string, Promise<void>>()

      // Helper to ensure a directory exists (creates it if needed, caches the promise)
      const ensureDirectory = async (dirPath: string): Promise<void> => {
        if (!dirPath) return

        // Check if we're already creating this directory
        if (dirCreationPromises.has(dirPath)) {
          return dirCreationPromises.get(dirPath)!
        }

        // Create parent directory first (if any)
        const parts = dirPath.split('/')
        const name = parts.pop()!
        const parentPath = parts.join('/')

        // Ensure parent exists first
        if (parentPath) {
          await ensureDirectory(parentPath)
        }

        // Create this directory
        const root =
          directory === '/' ? `/${parentPath}` : `${directory}/${parentPath}`

        const promise = createDirectory(serverId, root || '/', name).catch(
          () => {
            // Ignore errors - directory might already exist
          }
        )

        dirCreationPromises.set(dirPath, promise)
        return promise
      }

      // Prepare all uploads with their AbortControllers
      // This builds the data structure without triggering state updates yet
      const preparedUploads = filesWithPaths.map(({ file, path }) => {
        const controller = new AbortController()
        const displayName = path

        // Calculate the target directory for this file
        const pathParts = path.split('/')
        pathParts.pop() // Remove filename
        const relativeDirPath = pathParts.join('/')
        const targetDir =
          relativeDirPath.length > 0
            ? directory === '/'
              ? `/${relativeDirPath}`
              : `${directory}/${relativeDirPath}`
            : directory

        return {
          file,
          displayName,
          controller,
          relativeDirPath,
          targetDir,
        }
      })

      // BATCH ADD all uploads to state in a single update
      // This prevents 15K individual state updates
      pushFileUploadsBatch(
        preparedUploads.map(({ displayName, controller, file }) => ({
          name: displayName,
          data: {
            abort: controller,
            loaded: 0,
            total: file.size,
          },
          status: 'preparing' as const,
        }))
      )

      // Create upload tasks that will run in parallel
      const uploadTasks = preparedUploads.map(
        ({ file, displayName, controller, relativeDirPath, targetDir }) => {
          return async () => {
            try {
              // First, ensure the directory exists (parallel with other dir creations)
              if (relativeDirPath) {
                await ensureDirectory(relativeDirPath)
              }

              // Update status to uploading
              setUploadStatus(displayName, 'uploading')

              // Get upload URL and upload
              const url = await getFileUploadUrl(serverId)
              await axios.post(
                url,
                { files: file },
                {
                  signal: controller.signal,
                  headers: { 'Content-Type': 'multipart/form-data' },
                  params: { directory: targetDir },
                  onUploadProgress: (data) => {
                    setUploadProgress(displayName, data.loaded)
                  },
                }
              )

              // Success!
              markUploadComplete(displayName)
              return { success: true, name: displayName }
            } catch (error) {
              if (
                axios.isCancel(error) ||
                (error as any)?.code === 'ERR_CANCELED'
              ) {
                return { success: false, name: displayName, cancelled: true }
              }

              // Mark as failed (moves to Failed tab in overlay)
              const errorMessage = getErrorMessage(error)
              markUploadFailed(displayName, errorMessage)
              return { success: false, name: displayName, error }
            }
          }
        }
      )

      // Execute all uploads in parallel (each handles its own directory creation)
      Promise.all(uploadTasks.map((fn) => fn())).then((results) => {
        const successCount = results.filter((r) => r.success).length
        if (successCount > 0 && onUploadComplete) {
          onUploadComplete()
        }
      })
    },
    [
      serverId,
      directory,
      pushFileUploadsBatch,
      setUploadProgress,
      setUploadStatus,
      markUploadComplete,
      markUploadFailed,
      onUploadComplete,
      getErrorMessage,
    ]
  )

  // Wrapper to check file count and show warning for large uploads
  const startUpload = useCallback(
    (files: FileWithPath[]) => {
      if (files.length >= LARGE_UPLOAD_THRESHOLD) {
        // Show warning dialog for large uploads
        setPendingFiles(files)
        setShowLargeUploadWarning(true)
      } else {
        // Proceed directly for small uploads
        uploadFiles(files)
      }
    },
    [uploadFiles]
  )

  // Handle confirming large upload
  const confirmLargeUpload = useCallback(() => {
    setShowLargeUploadWarning(false)
    uploadFiles(pendingFiles)
    setPendingFiles([])
  }, [uploadFiles, pendingFiles])

  // Handle canceling large upload
  const cancelLargeUpload = useCallback(() => {
    setShowLargeUploadWarning(false)
    setPendingFiles([])
  }, [])

  // Handle simple file uploads (from file input)
  const onFileSubmission = useCallback(
    (files: FileList) => {
      const list = Array.from(files)

      // Convert to FileWithPath format (no subdirectories)
      const filesWithPaths: FileWithPath[] = list.map((file) => ({
        file,
        path: file.name,
      }))

      startUpload(filesWithPaths)

      // Reset file input
      if (fileUploadInput.current) {
        fileUploadInput.current.value = ''
      }
    },
    [startUpload]
  )

  // Handle folder input (using webkitRelativePath)
  const onFolderSubmission = useCallback(
    (files: FileList) => {
      const list = Array.from(files)

      // Use webkitRelativePath which includes the folder structure
      const filesWithPaths: FileWithPath[] = list
        .filter((file) => file.size > 0) // Filter out empty entries
        .map((file) => ({
          file,
          path: file.webkitRelativePath || file.name,
        }))

      if (filesWithPaths.length === 0) {
        toast.error('No files found in the selected folder')
        return
      }

      startUpload(filesWithPaths)

      // Reset folder input
      if (folderUploadInput.current) {
        folderUploadInput.current.value = ''
      }
    },
    [startUpload]
  )

  // Handle drag/drop with folder support
  const handleDrop = useCallback(
    async (e: DragEvent | React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setDragActive(false)

      if (!e.dataTransfer?.items.length) return

      try {
        const { files } = await extractFilesFromDataTransfer(e.dataTransfer)

        if (files.length === 0) {
          toast.error('No files found')
          return
        }

        startUpload(files)
      } catch (error) {
        console.error('Error processing dropped items:', error)
        toast.error('Failed to process dropped items')
      }
    },
    [startUpload]
  )

  // Set up drag/drop event listeners
  useEffect(() => {
    let dragCounter = 0

    const preventDefaults = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }

    const handleDragEnter = (e: DragEvent) => {
      preventDefaults(e)
      dragCounter++

      if (isFileOrDirectory(e) && dragCounter === 1) {
        setDragActive(true)
      }
    }

    const handleDragLeave = (e: DragEvent) => {
      preventDefaults(e)
      dragCounter--

      if (dragCounter === 0) {
        setDragActive(false)
      }
    }

    const handleDragOver = (e: DragEvent) => {
      preventDefaults(e)
    }

    const onDrop = (e: DragEvent) => {
      dragCounter = 0
      handleDrop(e)
    }

    document.addEventListener('dragenter', handleDragEnter, true)
    document.addEventListener('dragleave', handleDragLeave, true)
    document.addEventListener('dragover', handleDragOver, true)
    document.addEventListener('drop', onDrop, true)

    return () => {
      document.removeEventListener('dragenter', handleDragEnter, true)
      document.removeEventListener('dragleave', handleDragLeave, true)
      document.removeEventListener('dragover', handleDragOver, true)
      document.removeEventListener('drop', onDrop, true)
    }
  }, [handleDrop])

  function isFileOrDirectory(event: DragEvent): boolean {
    if (!event.dataTransfer?.types) return false
    return event.dataTransfer.types.some(
      (value) => value.toLowerCase() === 'files'
    )
  }

  return (
    <>
      {/* Drag overlay */}
      {dragActive && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center"
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) {
              setDragActive(false)
            }
          }}
          onDrop={(e) => handleDrop(e)}
        >
          <div className="flex items-center space-x-4 bg-black rounded p-6 mx-10 max-w-sm ring-4 ring-blue-500/60 pointer-events-none">
            <CloudUploadIcon className="w-10 h-10 flex-shrink-0 text-white" />
            <p className="text-lg text-white text-center">
              Drag and drop files or folders to upload.
            </p>
          </div>
        </div>
      )}

      {/* Hidden file input for files */}
      <input
        type="file"
        ref={fileUploadInput}
        className="hidden"
        onChange={(e) => {
          if (!e.currentTarget.files) return
          onFileSubmission(e.currentTarget.files)
        }}
        multiple
      />

      {/* Hidden file input for folders */}
      <input
        type="file"
        ref={folderUploadInput}
        className="hidden"
        onChange={(e) => {
          if (!e.currentTarget.files) return
          onFolderSubmission(e.currentTarget.files)
        }}
        // @ts-expect-error - webkitdirectory is not in the standard types
        webkitdirectory=""
        directory=""
        multiple
      />

      {/* Upload button with dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={`w-full sm:w-auto ${className || ''}`}
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload
            <ChevronDown className="h-3 w-3 ml-1 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => fileUploadInput.current?.click()}>
            <Upload className="h-4 w-4 mr-2" />
            Upload Files
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => folderUploadInput.current?.click()}>
            <FolderUp className="h-4 w-4 mr-2" />
            Upload Folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Large upload warning dialog */}
      <Dialog
        open={showLargeUploadWarning}
        onOpenChange={setShowLargeUploadWarning}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Large Upload Detected
            </DialogTitle>
            <DialogDescription asChild>
              <div className="text-muted-foreground text-sm text-left pt-2 space-y-3">
                <p>
                  You&apos;re about to upload{' '}
                  <strong>{pendingFiles.length.toLocaleString()} files</strong>.
                  Uploading hundreds of files at once may have a performance
                  impact on your browser.
                </p>
                <div className="flex items-start gap-2 p-3 bg-muted rounded-md">
                  <Terminal className="h-4 w-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    For large uploads, consider using <strong>SFTP</strong>{' '}
                    instead for better performance and reliability.
                  </p>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={cancelLargeUpload}
              className="sm:flex-1"
            >
              Cancel
            </Button>
            <Button onClick={confirmLargeUpload} className="sm:flex-1">
              Upload Anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
