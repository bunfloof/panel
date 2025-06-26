'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { loadDirectory, FileObject } from '@/api/server/files'
import pullFileRequest from '@/api/server/files/pullFileRequest'
import resolveRedirect from '@/api/v1/resolver/resolveRedirect'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  FolderIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  HomeIcon,
  CheckCircleIcon,
  DownloadIcon,
  Archive,
} from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { toast } from 'sonner'

interface SaveJarModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  fileUrl: string
  fileName: string
  fileSize?: number | null
  onComplete?: () => void
}

// Format file size
const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  } else if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  } else if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`
  }
  return `${bytes} B`
}

export default function SaveJarModal({
  open,
  onOpenChange,
  fileUrl,
  fileName,
  fileSize,
  onComplete,
}: SaveJarModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [directories, setDirectories] = useState<FileObject[]>([])
  const [currentPath, setCurrentPath] = useState<string>('/')
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set(['/']))
  const [directoryTree, setDirectoryTree] = useState<Map<string, FileObject[]>>(
    new Map()
  )
  const [selectedDirectory, setSelectedDirectory] = useState<string>('/')

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  // Function to load directory contents
  const loadDirectoryContents = useCallback(
    async (path: string) => {
      try {
        setIsLoading(true)
        const contents = await loadDirectory(serverId, path)

        // Filter to only show directories
        const dirContents = contents.filter((item) => !item.isFile)

        // Update directory tree map
        setDirectoryTree((prev) => new Map(prev).set(path, dirContents))

        if (path === '/') {
          setDirectories(dirContents)
        }
      } catch (error) {
        console.error('Failed to load directory contents:', error)
        // Don't show error message for 500 errors (empty directories are expected to return 500)
        setDirectoryTree((prev) => new Map(prev).set(path, []))

        if (path === '/') {
          setDirectories([])
        }
      } finally {
        setIsLoading(false)
      }
    },
    [serverId]
  )

  // Initial load effect
  useEffect(() => {
    if (open) {
      setCurrentPath('/')
      setSelectedDirectory('/')
      setExpandedDirs(new Set(['/']))
      setDirectoryTree(new Map())
      setError(null)
      loadDirectoryContents('/')
    }
  }, [open, loadDirectoryContents])

  // Toggle directory expansion
  const toggleDirectory = async (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()

    if (expandedDirs.has(path)) {
      // Close this directory
      const newExpanded = new Set(expandedDirs)
      newExpanded.delete(path)
      setExpandedDirs(newExpanded)
    } else {
      // Open this directory and load its contents if not loaded yet
      const newExpanded = new Set(expandedDirs)
      newExpanded.add(path)
      setExpandedDirs(newExpanded)

      if (!directoryTree.has(path)) {
        await loadDirectoryContents(path)
      }
    }
  }

  // Select a directory
  const selectDirectory = (path: string) => {
    setCurrentPath(path)
    setSelectedDirectory(path)
  }

  // Handle save to server
  const handleSaveToServer = async () => {
    setError(null)
    setIsSaving(true)

    try {
      // First, resolve the redirect to get the direct URL
      let resolvedUrl = fileUrl
      try {
        const redirectResult = await resolveRedirect(fileUrl)
        resolvedUrl = redirectResult.resolvedUrl
      } catch (redirectError) {
        console.warn(
          'Failed to resolve redirect, using original URL:',
          redirectError
        )
        // Continue with original URL if redirect resolution fails
      }

      await pullFileRequest(serverId, {
        url: resolvedUrl,
        directory: selectedDirectory === '/' ? undefined : selectedDirectory,
        filename: fileName,
        foreground: true,
      })

      toast.success(
        `Server jar "${fileName}" is being downloaded to the server`,
        {
          description: `Saving to: ${selectedDirectory}`,
        }
      )

      onOpenChange(false)
      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to save jar to server:', error)
      setError('Failed to start jar download. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  // Render directory tree item
  const renderDirectoryItem = (item: FileObject, basePath: string = '/') => {
    const itemPath =
      basePath === '/' ? `/${item.name}` : `${basePath}/${item.name}`
    const isExpanded = expandedDirs.has(itemPath)
    const children = directoryTree.get(itemPath) || []
    const isSelected = currentPath === itemPath

    return (
      <div
        key={itemPath}
        className="select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className={`flex items-center py-1.5 px-2 hover:bg-gray-50 rounded cursor-pointer ${
            isSelected ? 'bg-blue-50 text-blue-700 font-medium' : ''
          }`}
          onClick={() => selectDirectory(itemPath)}
        >
          <button
            className="mr-1 p-0.5 hover:bg-gray-200 rounded"
            onClick={(e) => toggleDirectory(itemPath, e)}
          >
            {isExpanded ? (
              <ChevronDownIcon size={14} />
            ) : (
              <ChevronRightIcon size={14} />
            )}
          </button>
          <FolderIcon size={16} className="mr-2 text-blue-500" />
          <span className="truncate text-sm">{item.name}</span>

          {isSelected && (
            <div className="ml-auto flex items-center">
              <CheckCircleIcon size={14} className="text-green-500" />
              <span className="text-xs ml-1 text-green-600">Selected</span>
            </div>
          )}
        </div>

        {isExpanded && (
          <div className="pl-6">
            {children.map((child) => renderDirectoryItem(child, itemPath))}
          </div>
        )}
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Archive size={20} />
            Save Server Jar to Server
          </DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* File Info */}
        <div className="mb-4 p-3 bg-muted/50 rounded border">
          <div className="text-sm">
            <div className="font-medium mb-1">
              File: {fileName}
              {fileSize && (
                <span className="text-muted-foreground ml-2">
                  ({formatFileSize(fileSize)})
                </span>
              )}
            </div>
            <div className="text-muted-foreground text-xs">
              This server jar will be downloaded in the background to the
              selected directory.
            </div>
          </div>
        </div>

        {/* Directory Selection */}
        <div className="border rounded overflow-hidden">
          <div className="p-2 bg-gray-50 border-b">
            <h3 className="text-sm font-medium">
              Select Destination Directory
            </h3>
          </div>

          {/* Directory tree */}
          <div
            className="p-2 h-[300px] overflow-auto"
            onContextMenu={(e) => e.preventDefault()}
          >
            {isLoading && directories.length === 0 ? (
              <div className="flex justify-center items-center h-32">
                <Spinner size="md" />
              </div>
            ) : (
              <div className="directory-tree">
                <div
                  className={`flex items-center py-1.5 px-2 hover:bg-gray-50 rounded cursor-pointer ${
                    currentPath === '/'
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : ''
                  }`}
                  onClick={() => selectDirectory('/')}
                >
                  <button
                    className="mr-1 p-0.5 hover:bg-gray-200 rounded"
                    onClick={(e) => toggleDirectory('/', e)}
                  >
                    {expandedDirs.has('/') ? (
                      <ChevronDownIcon size={14} />
                    ) : (
                      <ChevronRightIcon size={14} />
                    )}
                  </button>
                  <HomeIcon size={16} className="mr-2 text-blue-500" />
                  <span className="truncate text-sm">home (root)</span>

                  {currentPath === '/' && (
                    <div className="ml-auto flex items-center">
                      <CheckCircleIcon size={14} className="text-green-500" />
                      <span className="text-xs ml-1 text-green-600">
                        Selected
                      </span>
                    </div>
                  )}
                </div>

                {expandedDirs.has('/') && (
                  <div className="pl-6">
                    {directories.map((dir) => renderDirectoryItem(dir))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Manual Path Input */}
        <div className="mt-4">
          <label className="text-sm font-medium mb-2 block">
            Selected Directory Path:
          </label>
          <Input
            value={selectedDirectory}
            onChange={(e) => setSelectedDirectory(e.target.value)}
            placeholder="/"
            className="text-sm"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Jar file will be saved to:{' '}
            <span className="font-mono">{selectedDirectory || '/'}</span>
          </p>
        </div>

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button onClick={handleSaveToServer} disabled={isSaving || isLoading}>
            {isSaving ? (
              <>
                <Spinner className="mr-2" size="sm" />
                Downloading...
              </>
            ) : (
              <>
                <DownloadIcon className="mr-2" size={16} />
                Save to Server
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
