'use client'

import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { CloudUploadIcon, Upload, FolderUp } from 'lucide-react'
import { useFilesStore } from '@/stores/filesStore'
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
import { ChevronDown } from 'lucide-react'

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
  const items = Array.from(dataTransfer.items)

  for (const item of items) {
    if (item.kind !== 'file') continue

    const entry = item.webkitGetAsEntry?.()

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
        const file = await new Promise<File>((resolve, reject) => {
          fileEntry.file(resolve, reject)
        })
        files.push({ file, path: file.name })
      }
    } else {
      // Fallback for browsers without webkitGetAsEntry
      const file = item.getAsFile()
      if (file) {
        files.push({ file, path: file.name })
      }
    }
  }

  return { files, hasDirectories }
}

// Get unique directory paths from file paths (sorted by depth for creation order)
function getUniqueDirectories(files: FileWithPath[]): string[] {
  const dirs = new Set<string>()

  for (const { path } of files) {
    const parts = path.split('/')
    // Skip the last part (filename), only collect directory paths
    for (let i = 1; i < parts.length; i++) {
      dirs.add(parts.slice(0, i).join('/'))
    }
  }

  // Sort by depth (shallow directories first) so parent dirs are created before children
  return Array.from(dirs).sort((a, b) => {
    const depthA = a.split('/').length
    const depthB = b.split('/').length
    return depthA - depthB
  })
}

export default function UploadButton({
  className,
  onUploadComplete,
}: UploadButtonProps) {
  const fileUploadInput = useRef<HTMLInputElement>(null)
  const folderUploadInput = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const { directory, pushFileUpload, setUploadProgress, markUploadComplete } =
    useFilesStore()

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
  const uploadFiles = useCallback(
    async (filesWithPaths: FileWithPath[]) => {
      if (filesWithPaths.length === 0) return

      // Get unique directories that need to be created
      const dirsToCreate = getUniqueDirectories(filesWithPaths)

      // Create all directories first (in order of depth)
      // We don't wait for success - if directory exists, API won't fail
      if (dirsToCreate.length > 0) {
        for (const dir of dirsToCreate) {
          const parts = dir.split('/')
          const name = parts.pop()!
          const root =
            directory === '/'
              ? `/${parts.join('/')}`
              : `${directory}/${parts.join('/')}`

          try {
            await createDirectory(serverId, root || '/', name)
          } catch (error) {
            // Ignore errors - directory might already exist
            console.log(`Directory ${dir} might already exist, continuing...`)
          }
        }
      }

      // Now upload all files
      const uploads = filesWithPaths.map(({ file, path }) => {
        const controller = new AbortController()

        // Display name shows full path for folder uploads
        const displayName = path

        // Track the upload
        pushFileUpload(displayName, {
          abort: controller,
          loaded: 0,
          total: file.size,
        })

        // Calculate the target directory for this file
        const pathParts = path.split('/')
        const fileName = pathParts.pop()!
        const relativeDirPath = pathParts.join('/')
        const targetDir =
          relativeDirPath.length > 0
            ? directory === '/'
              ? `/${relativeDirPath}`
              : `${directory}/${relativeDirPath}`
            : directory

        // Return a function that executes the upload
        return () =>
          getFileUploadUrl(serverId)
            .then((url) =>
              axios.post(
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
            )
            .then(() => {
              markUploadComplete(displayName)
              return { success: true, name: displayName }
            })
            .catch((error) => {
              if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
                return { success: false, name: displayName, cancelled: true }
              }

              toast.error(`Failed to upload ${displayName}`, {
                description: getErrorMessage(error),
              })
              useFilesStore.getState().cancelFileUpload(displayName)
              return { success: false, name: displayName, error }
            })
      })

      // Execute all uploads in parallel
      Promise.all(uploads.map((fn) => fn())).then((results) => {
        const successCount = results.filter((r) => r.success).length
        if (successCount > 0 && onUploadComplete) {
          onUploadComplete()
        }
      })
    },
    [
      serverId,
      directory,
      pushFileUpload,
      setUploadProgress,
      markUploadComplete,
      onUploadComplete,
      getErrorMessage,
    ]
  )

  // Handle simple file uploads (from file input)
  const onFileSubmission = useCallback(
    (files: FileList) => {
      const list = Array.from(files)

      // Convert to FileWithPath format (no subdirectories)
      const filesWithPaths: FileWithPath[] = list.map((file) => ({
        file,
        path: file.name,
      }))

      uploadFiles(filesWithPaths)

      // Reset file input
      if (fileUploadInput.current) {
        fileUploadInput.current.value = ''
      }
    },
    [uploadFiles]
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

      uploadFiles(filesWithPaths)

      // Reset folder input
      if (folderUploadInput.current) {
        folderUploadInput.current.value = ''
      }
    },
    [uploadFiles]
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

        uploadFiles(files)
      } catch (error) {
        console.error('Error processing dropped items:', error)
        toast.error('Failed to process dropped items')
      }
    },
    [uploadFiles]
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
    </>
  )
}
