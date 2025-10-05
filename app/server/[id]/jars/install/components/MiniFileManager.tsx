'use client'

import { useState, useEffect } from 'react'
import {
  Loader2,
  File,
  Folder,
  Check,
  Square,
  AlertTriangle,
} from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import loadDirectory, { FileObject } from '@/api/server/files/loadDirectory'
import getFileContents from '@/api/server/files/getFileContents'
import { DeletionOption } from './DeletionOptions'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'

interface MiniFileManagerProps {
  selectedFiles: string[]
  onFilesChange: (files: string[]) => void
  deletionOptions: DeletionOption[]
  disabled?: boolean
  onWorldFoldersChange?: (worldFolders: string[]) => void
  onWorldConfirmationChange?: (confirmation: string) => void
  worldConfirmation?: string
}

export function MiniFileManager({
  selectedFiles,
  onFilesChange,
  deletionOptions,
  disabled,
  onWorldFoldersChange,
  onWorldConfirmationChange,
  worldConfirmation,
}: MiniFileManagerProps) {
  const { server } = useServerStore()
  const [files, setFiles] = useState<FileObject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [worldFolders, setWorldFolders] = useState<string[]>([])

  // Use internal state only if no external confirmation is provided
  const [internalWorldConfirmation, setInternalWorldConfirmation] = useState('')
  const currentWorldConfirmation =
    worldConfirmation !== undefined
      ? worldConfirmation
      : internalWorldConfirmation

  // Load files from root directory and detect world folders
  useEffect(() => {
    const fetchFiles = async () => {
      if (!server?.uuid) return

      try {
        setLoading(true)
        setError(null)
        const rootFiles = await loadDirectory(server.uuid, '/')
        setFiles(rootFiles)

        // Detect world folders
        const detectedWorldFolders: string[] = []

        // Common world folder names
        const commonWorldNames = [
          'world',
          'DIM1',
          'DIM-1',
          'region',
          'playerdata',
        ]

        // Check for common world folders
        rootFiles.forEach((file) => {
          if (!file.isFile) {
            const fileName = file.name.toLowerCase()

            // Check common world folder names
            if (
              commonWorldNames.some(
                (worldName) => fileName === worldName.toLowerCase()
              )
            ) {
              detectedWorldFolders.push(file.name)
            }

            // Check for dimension folders (ending with _the_end or _nether)
            if (fileName.endsWith('_the_end') || fileName.endsWith('_nether')) {
              detectedWorldFolders.push(file.name)
            }
          }
        })

        // Try to read server.properties to get the actual world name
        try {
          const serverPropertiesContent = await getFileContents(
            server.uuid,
            '/server.properties',
            false
          )
          const lines = serverPropertiesContent.split('\n')

          for (const line of lines) {
            const trimmedLine = line.trim()
            if (
              trimmedLine.startsWith('level-name=') &&
              !trimmedLine.startsWith('#')
            ) {
              const worldName = trimmedLine.split('=')[1]?.trim()
              if (worldName && worldName !== 'world') {
                // Check if this custom world name exists as a folder
                const worldFolder = rootFiles.find(
                  (file) =>
                    !file.isFile &&
                    file.name.toLowerCase() === worldName.toLowerCase()
                )
                if (
                  worldFolder &&
                  !detectedWorldFolders.includes(worldFolder.name)
                ) {
                  detectedWorldFolders.push(worldFolder.name)
                }
              }
              break
            }
          }
        } catch (propertiesError) {
          console.log(
            'Could not read server.properties, using default world detection',
            propertiesError
          )
        }

        setWorldFolders(detectedWorldFolders)
        // Notify parent component about detected world folders
        if (onWorldFoldersChange) {
          onWorldFoldersChange(detectedWorldFolders)
        }
      } catch (err: unknown) {
        console.error('Failed to load files:', err)
        setError('Failed to load files')
      } finally {
        setLoading(false)
      }
    }

    fetchFiles()
  }, [server?.uuid, onWorldFoldersChange])

  // Update selected files based on deletion options
  useEffect(() => {
    if (files.length === 0) return

    let newSelectedFiles: string[] = []

    if (deletionOptions.includes('everything')) {
      // Select all files
      newSelectedFiles = files.map((file) => file.name)
    } else if (deletionOptions.includes('libraries-mods-only')) {
      // Select only libraries, kubejs, and mods directories
      newSelectedFiles = files
        .filter((file) => {
          const fileName = file.name.toLowerCase()
          return (
            fileName === 'libraries' ||
            fileName === 'kubejs' ||
            fileName === 'mods'
          )
        })
        .map((file) => file.name)
    } else {
      // Start with all files, then remove based on "keep" options
      newSelectedFiles = files
        .filter(
          (file) =>
            // Exclude some system files by default
            file.name !== '..' &&
            file.name !== '.' &&
            !file.name.startsWith('.')
        )
        .map((file) => file.name)

      if (deletionOptions.includes('keep-world')) {
        // Remove world-related files from selection
        newSelectedFiles = newSelectedFiles.filter(
          (fileName) => !worldFolders.includes(fileName)
        )
      }

      if (deletionOptions.includes('keep-configs')) {
        // Remove config-related files from selection
        newSelectedFiles = newSelectedFiles.filter(
          (fileName) =>
            !fileName.toLowerCase().includes('config') &&
            fileName !== 'config' &&
            fileName !== 'options.txt' &&
            fileName !== 'server.properties' &&
            !fileName.endsWith('.properties') &&
            !fileName.endsWith('.cfg') &&
            !fileName.endsWith('.conf')
        )
      }

      // If no deletion options are selected, don't select any files
      if (deletionOptions.length === 0) {
        newSelectedFiles = []
      }
    }

    onFilesChange(newSelectedFiles)
  }, [deletionOptions, files, worldFolders, onFilesChange])

  const toggleFile = (fileName: string) => {
    if (disabled) return

    if (selectedFiles.includes(fileName)) {
      onFilesChange(selectedFiles.filter((f) => f !== fileName))
    } else {
      onFilesChange([...selectedFiles, fileName])
    }
  }

  const formatFileSize = (bytes: number): string => {
    const sizes = ['B', 'KB', 'MB', 'GB']
    if (bytes === 0) return '0 B'
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`
  }

  const handleWorldConfirmationChange = (value: string) => {
    if (worldConfirmation !== undefined && onWorldConfirmationChange) {
      onWorldConfirmationChange(value)
    } else {
      setInternalWorldConfirmation(value)
    }
  }

  // Check if any selected world folders exist
  const selectedWorldFolders = selectedFiles.filter((fileName) =>
    worldFolders.includes(fileName)
  )
  const hasSelectedWorldFolders = selectedWorldFolders.length > 0
  const isWorldConfirmationValid =
    currentWorldConfirmation.toLowerCase().trim() === 'i agree'

  if (loading) {
    return (
      <div className="border rounded-lg p-8">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-muted-foreground">Loading files...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="border rounded-lg p-8 border-destructive/20 bg-destructive/10">
        <p className="text-destructive text-center">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Files to be deleted</h3>
        <span className="text-sm text-muted-foreground">
          {selectedFiles.length} of {files.length} files selected
        </span>
      </div>

      <div className="border rounded-lg max-h-64 overflow-y-auto">
        {files.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            No files found in the root directory
          </div>
        ) : (
          <div className="divide-y">
            {files
              .sort((a, b) => {
                // Sort folders first, then files
                if (!a.isFile && b.isFile) return -1
                if (a.isFile && !b.isFile) return 1
                // If both are files or both are folders, sort alphabetically
                return a.name.localeCompare(b.name)
              })
              .map((file) => {
                const isSelected = selectedFiles.includes(file.name)
                const isWorldFolder = worldFolders.includes(file.name)

                return (
                  <div
                    key={file.name}
                    className={`flex items-center space-x-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors ${
                      disabled ? 'opacity-50 cursor-not-allowed' : ''
                    } ${
                      isWorldFolder
                        ? 'bg-orange-500/10 dark:bg-orange-500/20 border-l-4 border-orange-500/50'
                        : ''
                    }`}
                    onClick={() => toggleFile(file.name)}
                  >
                    <div className="flex-shrink-0">
                      {isSelected ? (
                        <div className="bg-blue-500 rounded p-0.5">
                          <Check className="h-3 w-3 text-white" />
                        </div>
                      ) : (
                        <Square className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>

                    <div className="flex-shrink-0">
                      {file.isFile ? (
                        <File className="h-4 w-4 text-blue-500" />
                      ) : (
                        <Folder
                          className={`h-4 w-4 ${
                            isWorldFolder
                              ? 'text-orange-500'
                              : 'text-yellow-500'
                          }`}
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate flex items-center gap-2">
                        {file.name}
                        {isWorldFolder && (
                          <span className="text-xs bg-orange-500/20 text-orange-700 dark:text-orange-400 px-2 py-0.5 rounded">
                            World
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0 text-sm text-muted-foreground">
                      {file.isFile ? formatFileSize(file.size) : 'Folder'}
                    </div>
                  </div>
                )
              })}
          </div>
        )}
      </div>

      {/* World Deletion Confirmation */}
      {hasSelectedWorldFolders && (
        <Alert className="border-orange-500/50 bg-orange-500/10 dark:bg-orange-500/20">
          <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          <AlertDescription className="space-y-3">
            <div>
              <p className="font-medium text-orange-800 dark:text-orange-300 mb-1">
                World folder deletion detected
              </p>
              <p className="text-orange-700 dark:text-orange-400 text-sm">
                You have selected {selectedWorldFolders.length} world folder(s)
                for deletion:{' '}
                <span className="font-medium">
                  {selectedWorldFolders.join(', ')}
                </span>
              </p>
              <p className="text-orange-700 dark:text-orange-400 text-sm mt-1">
                This will permanently delete all world data including player
                progress, builds, and inventories.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-orange-800 dark:text-orange-300 mb-1">
                Type “I agree” to confirm world deletion:
              </label>
              <Input
                type="text"
                value={currentWorldConfirmation}
                onChange={(e) => handleWorldConfirmationChange(e.target.value)}
                placeholder="I agree"
                className={`border-orange-500/50 bg-background ${
                  !isWorldConfirmationValid && currentWorldConfirmation
                    ? 'border-red-500 bg-red-500/10'
                    : ''
                }`}
                disabled={disabled}
              />
              {currentWorldConfirmation && !isWorldConfirmationValid && (
                <p className="text-red-600 dark:text-red-400 text-xs mt-1">
                  Please type exactly “I agree” to confirm
                </p>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

// Export the validation function for use in parent component
export function validateWorldDeletion(
  selectedFiles: string[],
  worldFolders: string[],
  worldConfirmation: string
): boolean {
  const selectedWorldFolders = selectedFiles.filter((fileName) =>
    worldFolders.includes(fileName)
  )
  if (selectedWorldFolders.length === 0) return true
  return worldConfirmation.toLowerCase().trim() === 'i agree'
}
