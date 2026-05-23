'use client'

import { useState, useEffect, useRef } from 'react'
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
import { useFilesStore } from '@/stores/filesStore'
import {
  renameFiles,
  loadDirectory,
  FileObject,
  createDirectory,
} from '@/api/server/files'
import { basename, dirname, join } from 'path'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  FolderIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  HomeIcon,
  FolderPlusIcon,
  ArrowRightIcon,
  CheckCircleIcon,
} from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'

interface MoveFileModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  files: string[]
  onComplete?: () => void
}

export default function MoveFileModal({
  open,
  onOpenChange,
  files,
  onComplete,
}: MoveFileModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [directories, setDirectories] = useState<FileObject[]>([])
  const [currentPath, setCurrentPath] = useState<string>('/')
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set())
  const [directoryTree, setDirectoryTree] = useState<Map<string, FileObject[]>>(
    new Map()
  )
  const [showNewDirInput, setShowNewDirInput] = useState(false)
  const [newDirName, setNewDirName] = useState('')
  const [isCreatingDir, setIsCreatingDir] = useState(false)
  const [newDirParentPath, setNewDirParentPath] = useState('/')
  const [manualPath, setManualPath] = useState('')
  const [initialLoadComplete, setInitialLoadComplete] = useState(false)

  const treeContainerRef = useRef<HTMLDivElement>(null)

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const { directory: currentDirectory, setSelectedFiles } = useFilesStore()

  // Scroll to the selected directory in the tree
  const scrollToSelectedDirectory = (path: string) => {
    // Use requestAnimationFrame to ensure DOM has updated
    requestAnimationFrame(() => {
      if (treeContainerRef.current) {
        const selectedElement = treeContainerRef.current.querySelector(
          `[data-dir-path="${CSS.escape(path)}"]`
        )
        if (selectedElement) {
          selectedElement.scrollIntoView({
            block: 'center',
            behavior: 'instant',
          })
        }
      }
    })
  }

  // Load current directory content and initialize with file's directory
  useEffect(() => {
    if (open) {
      // Reset initial load state
      setInitialLoadComplete(false)

      const initializeTree = async () => {
        await loadDirectoryContents('/')

        // Set current path to match current directory first
        setCurrentPath(currentDirectory)

        // Initialize manualPath immediately for the correct view
        if (files.length === 1) {
          // For a single file, default to filename
          setManualPath(basename(files[0]))
        } else {
          // For multiple files, use "." for current directory
          setManualPath('.')
        }

        // If this is a file from a non-root directory, expand to it
        if (files.length > 0 && currentDirectory !== '/') {
          // Expand the directory tree to show the file's location
          await expandToPath(currentDirectory)
          // Scroll to the current directory after expansion
          scrollToSelectedDirectory(currentDirectory)
        }

        // Mark initial load as complete
        setInitialLoadComplete(true)
      }

      initializeTree()
    } else {
      // Reset when modal closes
      setInitialLoadComplete(false)
    }
  }, [open, files, currentDirectory]) // eslint-disable-line react-hooks/exhaustive-deps

  // Function to load directory contents
  const loadDirectoryContents = async (path: string) => {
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

      setCurrentPath(path)
      // Don't update manualPath here - keep it as the user entered it
    } catch (error) {
      console.error('Failed to load directory contents:', error)
      // Don't show error message for 500 errors (empty directories are expected to return 500)
      // Just set empty directory content instead
      setDirectoryTree((prev) => new Map(prev).set(path, []))

      if (path === '/') {
        setDirectories([])
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Toggle directory expansion
  const toggleDirectory = async (path: string, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()

    // Use path directly instead of joining with current path
    // This ensures consistent behavior with navigateToDirectory
    const fullPath = path

    if (expandedDirs.has(fullPath)) {
      // Close this directory
      const newExpanded = new Set(expandedDirs)
      newExpanded.delete(fullPath)
      setExpandedDirs(newExpanded)
    } else {
      // Open this directory and load its contents if not loaded yet
      const newExpanded = new Set(expandedDirs)
      newExpanded.add(fullPath)
      setExpandedDirs(newExpanded)

      if (!directoryTree.has(fullPath)) {
        await loadDirectoryContents(fullPath)
      }
    }
  }

  // Navigate to a directory and automatically expand it
  const navigateToDirectory = async (path: string) => {
    setCurrentPath(path)

    // Update manual path to match Pterodactyl format
    if (path === '/') {
      // Calculate how many levels up to go from current directory to root
      if (currentDirectory === '/') {
        // Already at root
        if (files.length === 1) {
          // For a single file, always include the filename
          setManualPath(basename(files[0]))
        } else {
          setManualPath('')
        }
      } else {
        const levelsUp = currentDirectory.split('/').filter(Boolean).length
        if (files.length === 1) {
          // For single file, include the filename
          setManualPath('../'.repeat(levelsUp) + basename(files[0]))
        } else {
          // For multiple files
          setManualPath('../'.repeat(levelsUp))
        }
      }
    } else if (path === currentDirectory) {
      // If selecting the current directory, use "."
      if (files.length === 1) {
        // For a single file in current directory, just use the filename
        setManualPath(basename(files[0]))
      } else {
        // For multiple files in current directory, use "."
        setManualPath('.')
      }
    } else {
      // Check if the target path is an ancestor of the current directory
      const isAncestor = currentDirectory.startsWith(path + '/')

      if (isAncestor) {
        // Calculate how many levels up we need to go
        const remainingPath = currentDirectory
          .substring(path.length)
          .split('/')
          .filter(Boolean).length

        // Create the correct "../" path
        if (files.length === 1) {
          // For single file, include the filename
          setManualPath('../'.repeat(remainingPath) + basename(files[0]))
        } else {
          // For multiple files
          setManualPath('../'.repeat(remainingPath))
        }
      } else {
        // This is not an ancestor path, so use the full relative path from current directory
        const commonPath = findCommonPath(currentDirectory, path)
        const currentRelative = currentDirectory
          .substring(commonPath.length)
          .split('/')
          .filter(Boolean)
        const targetRelative = path
          .substring(commonPath.length)
          .split('/')
          .filter(Boolean)

        let relativePath = ''
        if (currentRelative.length > 0) {
          // Need to go up first
          relativePath = '../'.repeat(currentRelative.length)
        }

        // Then add target parts
        if (targetRelative.length > 0) {
          relativePath += targetRelative.join('/')
        }

        if (files.length === 1) {
          // For single file, always add the filename at the end
          if (relativePath && !relativePath.endsWith('/')) {
            relativePath += '/'
          }
          relativePath += basename(files[0])
        } else {
          // Use default path for multiple files
          relativePath = relativePath || '.'
        }

        setManualPath(relativePath)
      }
    }

    // Auto-expand the directory when clicked
    if (!expandedDirs.has(path)) {
      const newExpanded = new Set(expandedDirs)
      newExpanded.add(path)
      setExpandedDirs(newExpanded)

      // Load contents if not already loaded
      if (!directoryTree.has(path)) {
        await loadDirectoryContents(path)
      }
    }
  }

  // Helper function to find common path between two paths
  const findCommonPath = (path1: string, path2: string): string => {
    const parts1 = path1.split('/').filter(Boolean)
    const parts2 = path2.split('/').filter(Boolean)

    let common = '/'
    for (let i = 0; i < Math.min(parts1.length, parts2.length); i++) {
      if (parts1[i] !== parts2[i]) break
      common += parts1[i] + '/'
    }

    return common
  }

  // Create new directory
  const handleCreateDirectory = async () => {
    if (!newDirName.trim()) return

    try {
      setIsCreatingDir(true)
      await createDirectory(serverId, newDirParentPath, newDirName.trim())

      // Reload the current directory to show the new folder
      await loadDirectoryContents(newDirParentPath)

      // Clear input and hide the form
      setNewDirName('')
      setShowNewDirInput(false)

      // Expand the parent directory to show the new folder
      const newExpanded = new Set(expandedDirs)
      newExpanded.add(newDirParentPath)
      setExpandedDirs(newExpanded)
    } catch (error) {
      console.error('Failed to create directory:', error)
      setError('Failed to create directory.')
    } finally {
      setIsCreatingDir(false)
    }
  }

  // Show new directory input in the tree
  const showNewDirForm = (parentPath: string) => {
    setNewDirParentPath(parentPath)
    setNewDirName('')
    setShowNewDirInput(true)
  }

  // Handle submit (move files)
  const handleMove = async () => {
    setError(null)

    try {
      // Format data for the API - paths should be relative to the root directory
      const data = files.map((file) => {
        // For the 'from', we just need the filename, as the API uses the root directory
        const fromFile = basename(file)

        // For the 'to', we need to determine destination format:
        // If moving multiple files, append the filename to the destination path
        // Otherwise, use the destination path exactly as entered
        let toPath

        if (files.length > 1) {
          // For multiple files, append filename to destination
          toPath = join(manualPath, fromFile)
        } else {
          // For a single file, use the destination exactly as entered
          toPath = manualPath
        }

        return {
          from: fromFile,
          to: toPath,
        }
      })

      console.log('Moving files with data:', {
        root: currentDirectory,
        files: data,
      })

      await renameFiles(serverId, currentDirectory, data)

      // Clear selection and close modal
      setSelectedFiles([])
      onOpenChange(false)

      // Call the completion callback
      if (onComplete) {
        onComplete()
      }
    } catch (error) {
      console.error('Failed to move file(s):', error)
      setError('Failed to move file(s). Please try again.')
    }
  }

  // Render directory tree item
  const renderDirectoryItem = (item: FileObject, basePath: string = '/') => {
    const itemPath = join(basePath, item.name)
    const isExpanded = expandedDirs.has(itemPath)
    const children = directoryTree.get(itemPath) || []
    const isSelected = currentPath === itemPath
    const isCurrent = itemPath === currentDirectory

    return (
      <div
        key={itemPath}
        className="select-none"
        data-dir-path={itemPath}
        // Prevent right-click browser menu to avoid confusion
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className={`flex items-center py-1.5 px-2 hover:bg-muted rounded cursor-pointer ${
            isSelected && initialLoadComplete
              ? 'bg-primary/10 text-primary font-medium'
              : ''
          }`}
          onClick={() => navigateToDirectory(itemPath)}
        >
          <button
            className="mr-1 p-0.5 hover:bg-muted-foreground/20 rounded"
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

          {isSelected && initialLoadComplete && (
            <div className="ml-auto flex items-center">
              <CheckCircleIcon size={14} className="text-green-500" />
              <span className="text-xs ml-1 text-green-600">
                {isCurrent ? 'Current' : 'Selected'}
              </span>
            </div>
          )}
        </div>

        {isExpanded && (
          <div className="pl-6">
            {showNewDirInput && newDirParentPath === itemPath && (
              <div className="flex items-center py-1 px-2">
                <div className="flex-1 flex items-center">
                  <FolderIcon
                    size={16}
                    className="mr-2 text-blue-500 opacity-50"
                  />
                  <Input
                    value={newDirName}
                    onChange={(e) => setNewDirName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleCreateDirectory()
                      } else if (e.key === 'Escape') {
                        setShowNewDirInput(false)
                      }
                    }}
                    placeholder="New folder name"
                    className="text-md h-7 py-0"
                    autoFocus
                    disabled={isCreatingDir}
                  />
                </div>
                <div className="flex ml-2">
                  <Button
                    size="sm"
                    className="h-7 px-2 py-0"
                    onClick={handleCreateDirectory}
                    disabled={isCreatingDir}
                  >
                    {isCreatingDir ? <Spinner size="sm" /> : 'Create'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 py-0 ml-1"
                    onClick={() => setShowNewDirInput(false)}
                    disabled={isCreatingDir}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {children.map((child) => renderDirectoryItem(child, itemPath))}
          </div>
        )}
      </div>
    )
  }

  // Function to expand directory tree to a specific path
  const expandToPath = async (targetPath: string) => {
    if (targetPath === '/') {
      setCurrentPath('/')
      setManualPath('')
      return
    }

    // Split path into segments
    const segments = targetPath.split('/').filter((seg) => seg.length > 0)
    if (segments.length === 0) return

    let currentSegmentPath = '/'

    // Add root to expanded dirs
    const newExpanded = new Set(expandedDirs)
    newExpanded.add('/')

    // Load root contents if not already loaded
    if (!directoryTree.has('/')) {
      await loadDirectoryContents('/')
    }

    // Expand each segment of the path
    for (const segment of segments) {
      currentSegmentPath = join(currentSegmentPath, segment)

      // Add to expanded directories
      newExpanded.add(currentSegmentPath)

      // Load contents if not already loaded
      if (!directoryTree.has(currentSegmentPath)) {
        await loadDirectoryContents(currentSegmentPath)
      }
    }

    // Update expanded dirs state and current path
    setExpandedDirs(newExpanded)
    setCurrentPath(targetPath)

    // Set path in Pterodactyl format
    if (targetPath === currentDirectory) {
      // This is the current directory
      if (files.length === 1) {
        // For a single file, default to filename
        setManualPath(basename(files[0]))
      } else {
        // For multiple files, use "." for current directory
        setManualPath('.')
      }
    } else if (dirname(currentDirectory) === targetPath) {
      // This is the parent directory of where we are
      if (files.length === 1) {
        // For single file, include the filename
        setManualPath(`../${basename(files[0])}`)
      } else {
        // For multiple files, just use '..'
        setManualPath('..')
      }
    } else {
      // Calculate the relative path from current directory to target path
      const commonPath = findCommonPath(currentDirectory, targetPath)
      const currentRelative = currentDirectory
        .substring(commonPath.length)
        .split('/')
        .filter(Boolean)
      const targetRelative = targetPath
        .substring(commonPath.length)
        .split('/')
        .filter(Boolean)

      let relativePath = ''
      if (currentRelative.length > 0) {
        // Need to go up first
        relativePath = '../'.repeat(currentRelative.length)
      }

      // Then add target parts
      if (targetRelative.length > 0) {
        relativePath += targetRelative.join('/')
      }

      setManualPath(relativePath || '.')
    }
  }

  // Handle manual path input change
  const handleManualPathChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Store the raw path exactly as entered
    setManualPath(e.target.value)
  }

  // Handle manual path submission
  const handleManualPathSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()

    // If it's a single file and the path doesn't end with the filename, add it
    if (files.length === 1) {
      const filename = basename(files[0])
      if (!manualPath.endsWith(filename)) {
        // If path is empty or ends with /, just append filename
        if (manualPath === '' || manualPath.endsWith('/')) {
          setManualPath(manualPath + filename)
        } else {
          // Otherwise add /filename
          setManualPath(manualPath + '/' + filename)
        }
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {files.length === 1 ? 'Move File' : `Move ${files.length} Files`}
          </DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Directory navigation - full width */}
        <div className="border rounded overflow-hidden">
          <div className="p-2 bg-muted border-b flex justify-between items-center">
            <h3 className="text-sm font-medium">
              Select Destination Directory
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => showNewDirForm(currentPath)}
            >
              <FolderPlusIcon size={16} className="mr-1" />
              <span className="text-xs">New Folder</span>
            </Button>
          </div>

          {/* Directory tree */}
          <div
            ref={treeContainerRef}
            className="p-2 h-[260px] overflow-auto"
            onContextMenu={(e) => e.preventDefault()}
          >
            {!initialLoadComplete ? (
              <div className="flex justify-center items-center h-full">
                <Spinner size="md" />
              </div>
            ) : (
              <div className="directory-tree">
                <div
                  data-dir-path="/"
                  className={`flex items-center py-1.5 px-2 hover:bg-muted rounded cursor-pointer ${
                    currentPath === '/' && initialLoadComplete
                      ? 'bg-primary/10 text-primary font-medium'
                      : ''
                  }`}
                  onClick={() => navigateToDirectory('/')}
                >
                  <button
                    className="mr-1 p-0.5 hover:bg-muted-foreground/20 rounded"
                    onClick={(e) => toggleDirectory('/', e)}
                  >
                    {expandedDirs.has('/') ? (
                      <ChevronDownIcon size={14} />
                    ) : (
                      <ChevronRightIcon size={14} />
                    )}
                  </button>
                  <HomeIcon size={16} className="mr-2 text-blue-500" />
                  <span className="truncate text-sm">home</span>

                  {currentPath === '/' && initialLoadComplete && (
                    <div className="ml-auto flex items-center">
                      <CheckCircleIcon size={14} className="text-green-500" />
                      <span className="text-xs ml-1 text-green-600">
                        {currentDirectory === '/' ? 'Current' : 'Selected'}
                      </span>
                    </div>
                  )}
                </div>

                {expandedDirs.has('/') && (
                  <>
                    {showNewDirInput && newDirParentPath === '/' && (
                      <div className="flex items-center py-1 px-2 pl-8">
                        <div className="flex-1 flex items-center">
                          <FolderIcon
                            size={16}
                            className="mr-2 text-blue-500 opacity-50"
                          />
                          <Input
                            value={newDirName}
                            onChange={(e) => setNewDirName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleCreateDirectory()
                              } else if (e.key === 'Escape') {
                                setShowNewDirInput(false)
                              }
                            }}
                            placeholder="New folder name"
                            className="text-md h-7 py-0"
                            autoFocus
                            disabled={isCreatingDir}
                          />
                        </div>
                        <div className="flex ml-2">
                          <Button
                            size="sm"
                            className="h-7 px-2 py-0"
                            onClick={handleCreateDirectory}
                            disabled={isCreatingDir}
                          >
                            {isCreatingDir ? <Spinner size="sm" /> : 'Create'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 py-0 ml-1"
                            onClick={() => setShowNewDirInput(false)}
                            disabled={isCreatingDir}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                    {directories.map((dir) => renderDirectoryItem(dir))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Move Preview - now at the bottom */}
        <div className="border rounded overflow-hidden mt-4">
          <div className="p-2 bg-muted border-b">
            <h3 className="text-sm font-medium">Move Preview</h3>
          </div>
          <div className="p-3">
            <div className="mb-3">
              <div className="text-xs text-muted-foreground mb-1">
                Location for this file or folder, relative to the current
                directory.
              </div>
              <form
                onSubmit={handleManualPathSubmit}
                className="flex items-center"
              >
                <div className="bg-primary/10 rounded text-md font-medium text-primary border border-primary/20 flex-1">
                  <Input
                    value={manualPath}
                    onChange={handleManualPathChange}
                    className="text-md h-9 border-none bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                    onBlur={handleManualPathSubmit}
                    placeholder=".. for parent directory, subdirectory/path for nested"
                  />
                </div>
              </form>
              <p className="text-xs mt-2 text-muted-foreground/70 break-all">
                <strong className="text-muted-foreground">New location:</strong>
                &nbsp; /home/container/
                {join(currentDirectory, manualPath).replace(
                  /^(\.\.\/|\/)+/,
                  ''
                )}
              </p>
            </div>

            <div className="mb-2">
              <div className="text-xs text-muted-foreground mb-1">
                Files to move:
              </div>
              <div className="p-2 rounded text-xs max-h-[110px] overflow-auto">
                <ul className="list-disc pl-5 space-y-1 text-sm">
                  {files.map((file, i) => (
                    <li key={i}>
                      <span className="truncate">{basename(file)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button onClick={handleMove} disabled={isLoading} className="bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-zinc-700 dark:hover:bg-zinc-600">
            {isLoading ? <Spinner className="mr-2" size="sm" /> : null}
            Move to Selected Directory
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
