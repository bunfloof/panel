'use client'

import { useState, memo } from 'react'
import { BorgBrowseEntry } from '@/api/borg'
import { useUserStore } from '@/stores/userStore'
import { useRouter } from 'next/navigation'
import BackupActionCheckbox from './BackupActionCheckbox'
import {
  Folder,
  File,
  Download,
  Eye,
  MoreHorizontal,
  Image,
  FileText,
  FileCode,
  Archive,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { downloadBackupFiles, selectiveRestore } from '@/api/borg'

interface Props {
  entry: BorgBrowseEntry
  backupName: string
  serverUuid: string
}

// Helper to format file sizes
const formatBytes = (bytes: number | null): string => {
  if (bytes === null || bytes === 0) return ' '

  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i]
}

// Helper to format dates
const formatDate = (dateString: string): string => {
  const date = new Date(dateString)
  return (
    date.toLocaleDateString() +
    ' ' +
    date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
  )
}

// Helper to get file icon based on extension - updated to match files page styling
const getFileIcon = (fileName: string, isDirectory: boolean) => {
  if (isDirectory) return <Folder className="h-5 w-5" />

  const ext = fileName.split('.').pop()?.toLowerCase()

  switch (ext) {
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'bmp':
    case 'svg':
      // eslint-disable-next-line jsx-a11y/alt-text
      return <Image className="h-5 w-5" />
    case 'txt':
    case 'md':
    case 'log':
      return <FileText className="h-5 w-5" />
    case 'js':
    case 'ts':
    case 'jsx':
    case 'tsx':
    case 'html':
    case 'css':
    case 'json':
    case 'xml':
    case 'yml':
    case 'yaml':
      return <FileCode className="h-5 w-5" />
    case 'zip':
    case 'tar':
    case 'gz':
    case 'rar':
    case '7z':
      return <Archive className="h-5 w-5" />
    default:
      return <File className="h-5 w-5" />
  }
}

// Helper to check if file can be viewed (text-based files)
const canViewFile = (fileName: string): boolean => {
  const ext = fileName.split('.').pop()?.toLowerCase()
  const viewableExtensions = [
    'txt',
    'md',
    'log',
    'js',
    'ts',
    'jsx',
    'tsx',
    'html',
    'css',
    'json',
    'xml',
    'yml',
    'yaml',
    'py',
    'java',
    'c',
    'cpp',
    'h',
    'php',
    'rb',
    'go',
    'rs',
    'sh',
    'bat',
    'ps1',
    'sql',
    'ini',
    'conf',
    'cfg',
  ]
  return viewableExtensions.includes(ext || '')
}

interface ClickableProps {
  entry: BorgBrowseEntry
  children: React.ReactNode
  onDirectoryClick: () => void
  onFileClick: () => void
}

// Wrapper component that makes file/folder names clickable based on their type
const Clickable = memo(
  ({ entry, children, onDirectoryClick, onFileClick }: ClickableProps) => {
    // Function to handle clicks
    const handleClick = (e: React.MouseEvent) => {
      if (entry.is_directory) {
        e.preventDefault()
        onDirectoryClick()
      } else if (canViewFile(entry.name)) {
        e.preventDefault()
        onFileClick()
      }
    }

    // If it's a file that's not viewable, don't make it clickable
    if (!entry.is_directory && !canViewFile(entry.name)) {
      return (
        <div className="flex flex-1 w-0 items-center px-2 py-2 overflow-hidden cursor-default">
          {children}
        </div>
      )
    }

    // For directories and viewable files, make them clickable
    return (
      <div
        onClick={handleClick}
        className="flex flex-1 w-0 items-center px-2 py-2 cursor-pointer overflow-hidden"
      >
        {children}
      </div>
    )
  }
)

Clickable.displayName = 'Clickable'

export default function BackupBrowserRow({
  entry,
  backupName,
  serverUuid,
}: Props) {
  const { data: user } = useUserStore()
  const [isDownloading, setIsDownloading] = useState(false)
  const [showConfirmRestore, setShowConfirmRestore] = useState(false)
  const [overwriteExisting, setOverwriteExisting] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const router = useRouter()

  const handleDownload = async () => {
    if (!user?.token || isDownloading) return

    setIsDownloading(true)
    try {
      toast.info('Generating download link...')
      await downloadBackupFiles(
        serverUuid,
        backupName,
        [entry.path],
        user.token
      )
      toast.success('Download started')
    } catch (error: unknown) {
      console.error('Error downloading file:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to download file'
      toast.error(errorMessage)
    } finally {
      setIsDownloading(false)
    }
  }

  const handleNavigation = () => {
    if (entry.is_directory) {
      // Navigate to subdirectory
      const path = `./browse?backup=${encodeURIComponent(
        backupName
      )}&path=${encodeURIComponent(entry.path)}`
      router.push(path)
    }
  }

  const handleView = () => {
    if (!entry.is_directory && canViewFile(entry.name)) {
      // Navigate to file viewer
      const path = `./browse/view?backup=${encodeURIComponent(
        backupName
      )}&file=${encodeURIComponent(entry.path)}`
      router.push(path)
    }
  }

  const handleRestore = async () => {
    if (!user?.token || isRestoring) return

    setShowConfirmRestore(false)
    setIsRestoring(true)

    try {
      const response = await selectiveRestore(
        serverUuid,
        backupName,
        {
          paths: [entry.path],
          overwrite_existing: overwriteExisting,
        },
        user.token
      )

      if (response.success) {
        toast.success(
          `Restore initiated for ${
            entry.is_directory ? 'directory' : 'file'
          }: ${entry.name}`
        )
      } else {
        toast.error(response.error || 'Failed to start restore')
      }
    } catch (error: unknown) {
      console.error('Failed to restore item:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to start restore'
      toast.error(errorMessage)
    } finally {
      setIsRestoring(false)
    }
  }

  const openRestoreDialog = () => {
    // Add delay to allow context menu to close naturally
    setTimeout(() => {
      setShowConfirmRestore(true)
    }, 50)
  }

  // Create backup row content - matching files page structure exactly
  const backupRowContent = (
    <>
      <BackupActionCheckbox path={entry.path} />

      <Clickable
        entry={entry}
        onDirectoryClick={handleNavigation}
        onFileClick={handleView}
      >
        <div className="flex-none text-muted-foreground mr-2 text-lg">
          {getFileIcon(entry.name, entry.is_directory)}
        </div>

        {/* File name with proper truncation */}
        <div className="flex-1 truncate text-sm">{entry.name}</div>

        {/* Size */}
        <div className="w-1/6 text-right mr-4 hidden sm:block whitespace-nowrap text-sm">
          {formatBytes(entry.size)}
        </div>

        {/* Modified */}
        <div className="w-1/5 text-right mr-4 hidden md:block whitespace-nowrap text-sm">
          {formatDate(entry.modified)}
        </div>
      </Clickable>

      {/* Actions */}
      <div className="w-10 flex justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {entry.is_directory ? (
              <>
                <DropdownMenuItem onClick={handleNavigation}>
                  <Folder className="h-4 w-4 mr-2" />
                  Open Directory
                </DropdownMenuItem>
                <DropdownMenuItem onClick={openRestoreDialog}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Restore Directory
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleDownload}
                  disabled={isDownloading}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Directory
                </DropdownMenuItem>
              </>
            ) : (
              <>
                {canViewFile(entry.name) && (
                  <DropdownMenuItem onClick={handleView}>
                    <Eye className="h-4 w-4 mr-2" />
                    View File
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={openRestoreDialog}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Restore File
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleDownload}
                  disabled={isDownloading}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download File
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )

  return (
    <>
      {/* Loading overlay for restore */}
      {isRestoring && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="rounded-lg text-center">
            <Spinner size="lg" className="mx-auto mb-4 text-neutral-300" />
            <p className="text-neutral-300">Starting restore...</p>
          </div>
        </div>
      )}

      {/* Restore confirmation dialog */}
      <Dialog open={showConfirmRestore} onOpenChange={setShowConfirmRestore}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Restore {entry.is_directory ? 'Directory' : 'File'}
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to restore{' '}
              <span className="font-semibold text-gray-900">{entry.name}</span>{' '}
              from this backup? This will restore the{' '}
              {entry.is_directory ? 'directory' : 'file'} to your server.
            </DialogDescription>
          </DialogHeader>

          {/* Options */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="overwrite-existing"
                checked={overwriteExisting}
                onCheckedChange={setOverwriteExisting}
              />
              <Label htmlFor="overwrite-existing" className="text-sm">
                Overwrite existing files
              </Label>
            </div>
          </div>

          {/* Show item path */}
          <div className="max-h-32 overflow-y-auto">
            <p className="text-sm font-medium mb-2">Restore path:</p>
            <div className="bg-muted rounded p-2 text-sm font-mono">
              {entry.path}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowConfirmRestore(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleRestore}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            className="flex items-center w-full border-b last:border-b-0 hover:bg-muted cursor-pointer overflow-hidden"
            data-name={entry.name}
          >
            {backupRowContent}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          {entry.is_directory ? (
            <>
              <ContextMenuItem
                onClick={handleNavigation}
                className="flex items-center gap-2"
              >
                <Folder className="h-4 w-4" />
                <span>Open Directory</span>
              </ContextMenuItem>
              <ContextMenuItem
                onClick={openRestoreDialog}
                className="flex items-center gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restore Directory</span>
              </ContextMenuItem>
              <ContextMenuItem
                onClick={handleDownload}
                className="flex items-center gap-2"
                disabled={isDownloading}
              >
                <Download className="h-4 w-4" />
                <span>Download Directory</span>
              </ContextMenuItem>
            </>
          ) : (
            <>
              {canViewFile(entry.name) && (
                <ContextMenuItem
                  onClick={handleView}
                  className="flex items-center gap-2"
                >
                  <Eye className="h-4 w-4" />
                  <span>View File</span>
                </ContextMenuItem>
              )}
              <ContextMenuItem
                onClick={openRestoreDialog}
                className="flex items-center gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restore File</span>
              </ContextMenuItem>
              <ContextMenuItem
                onClick={handleDownload}
                className="flex items-center gap-2"
                disabled={isDownloading}
              >
                <Download className="h-4 w-4" />
                <span>Download File</span>
              </ContextMenuItem>
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>
    </>
  )
}
