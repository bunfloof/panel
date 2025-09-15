'use client'

import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { CloudUploadIcon, Upload } from 'lucide-react'
import { useFilesStore } from '@/stores/filesStore'
import { getFileUploadUrl } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import axios from 'axios'
import { toast } from 'sonner'
import { useServerStore } from '@/stores/serverStore'

interface UploadButtonProps {
  className?: string
  onUploadComplete?: () => void
}

export default function UploadButton({
  className,
  onUploadComplete,
}: UploadButtonProps) {
  const fileUploadInput = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const {
    directory,
    pushFileUpload,
    setUploadProgress,
    removeFileUpload,
    clearFileUploads,
  } = useFilesStore()

  // Handle file uploads
  const onFileSubmission = useCallback(
    async (files: FileList) => {
      const fileList = Array.from(files)

      // Check for folder uploads (not supported)
      if (
        fileList.some(
          (file) => !file.size || (!file.type && file.size === 4096)
        )
      ) {
        toast.error('Folder uploads are not supported')
        return
      }

      // Clear any previous error states
      clearFileUploads()

      try {
        // Create upload promises for each file
        const uploadPromises = fileList.map(async (file) => {
          const controller = new AbortController()

          // Track the upload
          pushFileUpload(file.name, {
            abort: controller,
            loaded: 0,
            total: file.size,
          })

          try {
            // Get fresh upload URL for each file (some APIs require this)
            const url = await getFileUploadUrl(serverId)

            // Use the same format as original Pterodactyl - plain object, not FormData
            await axios.post(
              url,
              { files: file }, // Match original Pterodactyl format
              {
                signal: controller.signal,
                headers: { 'Content-Type': 'multipart/form-data' },
                params: { directory },
                onUploadProgress: (progressEvent) => {
                  setUploadProgress(file.name, progressEvent.loaded)
                },
              }
            )

            // Success - remove after a delay
            setTimeout(() => removeFileUpload(file.name), 500)
            return { success: true, file }
          } catch (error) {
            const errorMsg = getErrorMessage(error)
            toast.error(`Error uploading ${file.name}`, {
              description: errorMsg,
            })
            removeFileUpload(file.name)
            return { success: false, file, error }
          }
        })

        // Execute all uploads in parallel
        const results = await Promise.all(uploadPromises)

        // Check results
        const successCount = results.filter((result) => result.success).length
        const failCount = results.length - successCount

        if (successCount > 0) {
          toast.success(
            `${successCount} file${
              successCount > 1 ? 's' : ''
            } uploaded successfully`
          )
          if (onUploadComplete) {
            onUploadComplete()
          }
        }

        if (failCount > 0 && successCount === 0) {
          toast.error(
            `Failed to upload ${failCount} file${failCount > 1 ? 's' : ''}`
          )
        }
      } catch (error) {
        console.error('Error uploading files:', error)
        toast.error('Failed to upload files', {
          description: getErrorMessage(error),
        })
        clearFileUploads()
      }

      // Reset file input
      if (fileUploadInput.current) {
        fileUploadInput.current.value = ''
      }
    },
    [
      serverId,
      directory,
      pushFileUpload,
      setUploadProgress,
      removeFileUpload,
      clearFileUploads,
      onUploadComplete,
    ]
  )

  // Create portal for upload overlay on drag
  useEffect(() => {
    let dragCounter = 0 // Track drag enter/leave to prevent flickering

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

      // Only hide overlay when all drag events have left
      if (dragCounter === 0) {
        setDragActive(false)
      }
    }

    const handleDragOver = (e: DragEvent) => {
      preventDefaults(e)
    }

    const handleDrop = (e: DragEvent) => {
      preventDefaults(e)
      dragCounter = 0 // Reset counter
      setDragActive(false)

      if (!e.dataTransfer?.files.length) return
      onFileSubmission(e.dataTransfer.files)
    }

    // Add event listeners with capture to ensure we catch all events
    document.addEventListener('dragenter', handleDragEnter, true)
    document.addEventListener('dragleave', handleDragLeave, true)
    document.addEventListener('dragover', handleDragOver, true)
    document.addEventListener('drop', handleDrop, true)

    // Clean up
    return () => {
      document.removeEventListener('dragenter', handleDragEnter, true)
      document.removeEventListener('dragleave', handleDragLeave, true)
      document.removeEventListener('dragover', handleDragOver, true)
      document.removeEventListener('drop', handleDrop, true)
    }
  }, [onFileSubmission])

  // Helper to check if drag event contains files
  function isFileOrDirectory(event: DragEvent): boolean {
    if (!event.dataTransfer?.types) {
      return false
    }

    return event.dataTransfer.types.some(
      (value) => value.toLowerCase() === 'files'
    )
  }

  // Extract error message from axios error
  const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error) && error.response) {
      // Handle specific error formats from the server
      if (error.response.data && error.response.data.error) {
        return error.response.data.error
      }

      // Handle validation errors format
      if (
        error.response.data &&
        error.response.data.errors &&
        error.response.data.errors.length > 0
      ) {
        return error.response.data.errors[0].detail
      }
    }

    // Fall back to general error handling
    return httpErrorToHuman(error)
  }

  return (
    <>
      {/* Drag overlay */}
      {dragActive && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center"
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            // Only hide if leaving the overlay itself, not child elements
            if (e.currentTarget === e.target) {
              setDragActive(false)
            }
          }}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragActive(false)
            if (!e.dataTransfer?.files.length) return
            onFileSubmission(e.dataTransfer.files)
          }}
        >
          <div className="flex items-center space-x-4 bg-black rounded p-6 mx-10 max-w-sm ring-4 ring-blue-500/60 pointer-events-none">
            <CloudUploadIcon className="w-10 h-10 flex-shrink-0 text-white" />
            <p className="text-lg text-white text-center">
              Drag and drop files to upload.
            </p>
          </div>
        </div>
      )}

      {/* Hidden file input */}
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

      {/* Upload button */}
      <Button
        className={className}
        onClick={() => fileUploadInput.current?.click()}
      >
        <Upload className="h-4 w-4 mr-1" />
        Upload
      </Button>
    </>
  )
}
