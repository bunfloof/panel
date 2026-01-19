/* eslint-disable @next/next/no-img-element */
'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import { Upload, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import useSWR from 'swr'
import loadDirectory, { FileObject } from '@/api/server/files/loadDirectory'
import getFileDownloadUrl from '@/api/server/files/getFileDownloadUrl'
import getFileUploadUrl from '@/api/server/files/getFileUploadUrl'
import deleteFiles from '@/api/server/files/deleteFiles'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

export default function ServerIconRow() {
  const { server } = useServerStore()
  const [iconPreview, setIconPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [iconExists, setIconExists] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Check if server-icon.png exists
  const { data: directoryData, mutate: mutateDirectory } = useSWR(
    server?.uuid ? [`directory-${server.uuid}`, '/'] : null,
    async ([, path]) => {
      if (!server?.uuid) return null
      return loadDirectory(server.uuid, path)
    }
  )

  // Check if server-icon.png exists in the directory
  useEffect(() => {
    if (directoryData) {
      const iconExists = directoryData.some(
        (file: FileObject) => file.name === 'server-icon.png' && file.isFile
      )
      setIconExists(iconExists)

      // If icon exists, get download URL for preview
      if (iconExists && server?.uuid) {
        setLoadingPreview(true)
        getFileDownloadUrl(server.uuid, 'server-icon.png')
          .then((url) => {
            setIconPreview(url)
            setLoadingPreview(false)
          })
          .catch((err) => {
            console.error('Failed to load server icon preview:', err)
            setIconPreview(null)
            setLoadingPreview(false)
          })
      } else {
        setIconPreview(null)
        setLoadingPreview(false)
      }
    }
  }, [directoryData, server?.uuid])

  const processFile = async (file: File): Promise<File> => {
    if (!file.type.startsWith('image/')) {
      throw new Error('File must be an image')
    }

    // Create canvas for resizing to 64x64
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()

    canvas.width = 64
    canvas.height = 64

    return new Promise((resolve, reject) => {
      img.onload = () => {
        if (!ctx) {
          reject(new Error('Failed to get canvas context'))
          return
        }

        // Draw and resize image to 64x64
        ctx.drawImage(img, 0, 0, 64, 64)

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Failed to create blob from image'))
            return
          }

          const resizedFile = new File([blob], 'server-icon.png', {
            type: 'image/png',
          })
          resolve(resizedFile)
        }, 'image/png')
      }

      img.onerror = () => reject(new Error('Failed to load image'))
      img.src = URL.createObjectURL(file)
    })
  }

  const handleFileSelect = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    if (!file || !server?.uuid) return

    setUploading(true)
    setLoadingPreview(true)

    try {
      // Process and resize the image
      const processedFile = await processFile(file)

      // Show immediate preview while uploading
      const previewUrl = URL.createObjectURL(processedFile)
      setIconPreview(previewUrl)
      setIconExists(true)
      setLoadingPreview(false)

      // Get upload URL
      const uploadUrl = await getFileUploadUrl(server.uuid)

      // Create FormData for upload
      const formData = new FormData()
      formData.append('files', processedFile)

      // Upload the file
      const response = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`)
      }

      // Refresh directory to sync with server
      await mutateDirectory()

      toast.success('Server icon uploaded successfully')
    } catch (error) {
      console.error('Failed to upload server icon:', error)
      toast.error(
        error instanceof Error ? error.message : 'Failed to upload server icon'
      )

      // Reset state on error
      setIconExists(false)
      setIconPreview(null)
      setLoadingPreview(false)
    } finally {
      setUploading(false)
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleDelete = async () => {
    if (!server?.uuid) return

    setDeleting(true)

    try {
      await deleteFiles(server.uuid, '/', ['server-icon.png'])

      // Update local state and refresh directory
      setIconExists(false)
      setIconPreview(null)
      await mutateDirectory()

      toast.success('Server icon deleted successfully')
    } catch (error) {
      console.error('Failed to delete server icon:', error)
      toast.error('Failed to delete server icon')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <tr className="border-b">
      <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
        Server Icon
      </th>
      <td className="px-4 py-2">
        <div className="flex items-center gap-4">
          {/* Icon Preview */}
          <div className="flex-shrink-0">
            {loadingPreview ? (
              <div className="w-16 h-16 rounded-md border-2 border-border flex items-center justify-center bg-muted/20">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : iconExists && iconPreview ? (
              <div
                className="relative cursor-pointer group"
                onClick={handleFileSelect}
                title="Click to change server icon"
              >
                <img
                  src={iconPreview}
                  alt="Server Icon"
                  className="w-16 h-16 rounded-md border-2 border-border transition-opacity group-hover:opacity-80"
                />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 rounded-md">
                  <Upload className="w-5 h-5 text-white" />
                </div>
              </div>
            ) : (
              <div
                className="w-16 h-16 rounded-md border-2 border-dashed border-muted-foreground/30 flex items-center justify-center bg-muted/20 cursor-pointer hover:border-muted-foreground/50 hover:bg-muted/30 transition-colors"
                onClick={handleFileSelect}
                title="Click to upload server icon"
              >
                <Upload className="w-6 h-6 text-muted-foreground/50" />
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              onClick={handleFileSelect}
              disabled={uploading || deleting}
              className="min-w-[120px]"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 mr-2" />
              )}
              {iconExists ? 'Change Icon' : 'Upload Icon'}
            </Button>

            {iconExists && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={uploading || deleting}
                  >
                    {deleting ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 mr-2" />
                    )}
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Server Icon</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete the server icon? This
                      action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {!iconExists && <></>}
      </td>
      <td className="p-4 w-8"></td>
    </tr>
  )
}
