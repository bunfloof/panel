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
        // Use toast instead of setting error message
        toast.error('Folder uploads are not supported')
        return
      }

      try {
        // Get the upload URL
        const url = await getFileUploadUrl(serverId)

        // Upload each file individually to match Pterodactyl's behavior
        const uploadPromises = fileList.map(async (file) => {
          // Create a controller for this file
          const controller = new AbortController()

          // Track the upload
          pushFileUpload(file.name, {
            abort: controller,
            loaded: 0,
            total: file.size,
          })

          // Create form data for this file
          const formData = new FormData()
          formData.append('files', file)
          formData.append('directory', directory)

          try {
            await axios.post(url, formData, {
              signal: controller.signal,
              headers: {
                'Content-Type': 'multipart/form-data',
              },
              params: { directory },
              onUploadProgress: (progressEvent) => {
                if (progressEvent.total) {
                  setUploadProgress(file.name, progressEvent.loaded)
                }
              },
            })

            // Success - remove after a delay
            setTimeout(() => removeFileUpload(file.name), 500)
            return { success: true, file }
          } catch (error) {
            // Handle specific file upload error
            const errorMsg = getErrorMessage(error)
            // Replace error message with toast
            toast.error(`Error uploading ${file.name}`, {
              description: errorMsg,
            })
            removeFileUpload(file.name)
            return { success: false, file, error }
          }
        })

        // Wait for all uploads to complete
        const results = await Promise.allSettled(uploadPromises)

        // Check results - if any succeeded, refresh the directory
        const anySuccess = results.some(
          (result) =>
            result.status === 'fulfilled' &&
            (result.value as { success: boolean; file: File; error?: unknown })
              .success
        )

        if (anySuccess && onUploadComplete) {
          onUploadComplete()
          // Show success toast for successfully uploaded files
          toast.success('Files uploaded successfully')
        }
      } catch (error) {
        // Handle general upload errors (like getting the URL)
        console.error('Error uploading files:', error)
        // Replace error message with toast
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
    // Create functions that can be removed later
    const preventDefaults = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }

    const handleDragEnter = (e: DragEvent) => {
      preventDefaults(e)
      if (isFileOrDirectory(e)) {
        setDragActive(true)
      }
    }

    const handleDragLeave = (e: DragEvent) => {
      preventDefaults(e)
      // Only set to false if we're leaving the window
      if (e.target === document || e.target === document.body) {
        setDragActive(false)
      }
    }

    const handleDragOver = (e: DragEvent) => {
      preventDefaults(e)
    }

    const handleDrop = (e: DragEvent) => {
      preventDefaults(e)
      setDragActive(false)

      if (!e.dataTransfer?.files.length) return
      onFileSubmission(e.dataTransfer.files)
    }

    // Add event listeners
    window.addEventListener('dragenter', handleDragEnter)
    window.addEventListener('dragleave', handleDragLeave)
    window.addEventListener('dragover', handleDragOver)
    window.addEventListener('drop', handleDrop)

    // Clean up
    return () => {
      window.removeEventListener('dragenter', handleDragEnter)
      window.removeEventListener('dragleave', handleDragLeave)
      window.removeEventListener('dragover', handleDragOver)
      window.removeEventListener('drop', handleDrop)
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
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault()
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
