'use client'

import { memo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  FileIcon,
  FolderIcon,
  FileArchiveIcon,
  FileSymlinkIcon,
  ArrowUpIcon,
} from 'lucide-react'
import { differenceInHours, format, formatDistanceToNow } from 'date-fns'
import {
  useFilesStore,
  encodePathSegments,
  formatFileSize,
} from '@/stores/filesStore'
import { FileObject } from '@/api/server/files'
import FileActionCheckbox from './FileActionCheckbox'
import FileDropdownMenu from './FileDropdownMenu'
import { dirname, join } from 'path'

interface ClickableProps {
  file: FileObject
  children: React.ReactNode
  onDirectoryClick: (directoryPath: string) => void
}

// Wrapper component that makes file/folder names clickable
const Clickable = memo(
  ({ file, children, onDirectoryClick }: ClickableProps) => {
    const params = useParams<{ id: string }>()
    const router = useRouter()
    const { directory } = useFilesStore()

    // For a real app, we'd also have permission checks here
    const canReadContents = true
    const canRead = true

    // Function to handle folder clicks
    const handleClick = (e: React.MouseEvent) => {
      if (!file.isFile) {
        e.preventDefault()
        // Navigate to subdirectory
        const newPath = join(directory, file.name)
        onDirectoryClick(newPath)
      }
    }

    // If it's a file that's not editable or we don't have permission, or
    // it's a directory we can't read, don't make it clickable
    if (
      (file.isFile && (!file.isEditable() || !canReadContents)) ||
      (!file.isFile && !canRead)
    ) {
      return <div className="flex-1 flex items-center">{children}</div>
    }

    // Using path parameters for files, query parameters for directories
    const path = encodePathSegments(join(directory, file.name))

    if (file.isFile) {
      return (
        <Link
          href={`/server/${params.id}/files/edit?dir=${path}`}
          className="flex-1 flex items-center hover:bg-gray-50"
        >
          {children}
        </Link>
      )
    }

    return (
      <div
        onClick={handleClick}
        className="flex-1 flex items-center hover:bg-gray-50 cursor-pointer"
      >
        {children}
      </div>
    )
  }
)

Clickable.displayName = 'Clickable'

interface FileObjectRowProps {
  file: FileObject
  onAction?: (
    action: 'delete' | 'update' | 'move',
    fileNames?: string[]
  ) => void
}

function FileObjectRow({ file, onAction }: FileObjectRowProps) {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const { directory, setDirectory } = useFilesStore()
  const serverId = params.id

  // Check if this is a parent directory entry (indicated by '..' name)
  const isParentDir = file.name === '..'
  
  // Handle directory navigation
  const handleDirectoryClick = (newPath: string) => {
    // Handle parent directory navigation specially
    if (isParentDir) {
      const parentPath = dirname(directory)
      setDirectory(parentPath)
      router.push(`/server/${serverId}/files?dir=${encodePathSegments(parentPath)}`)
      return
    }
    
    // Set new directory in store first for immediate UI update
    setDirectory(newPath)
    
    // Navigate to the new URL
    router.push(`/server/${serverId}/files?dir=${encodePathSegments(newPath)}`)
  }

  return (
    <div
      className="file-row flex border-b last:border-b-0 hover:bg-gray-50"
      data-name={file.name}
      onContextMenu={(e) => {
        e.preventDefault()
        // Dispatch a custom event that the dropdown menu can listen for
        window.dispatchEvent(
          new CustomEvent(`pterodactyl:files:ctx:${file.key}`, {
            detail: e.clientX,
          })
        )
      }}
    >
      {!isParentDir ? (
        <FileActionCheckbox name={file.name} />
      ) : (
        // No checkbox for parent directory
        <div className="w-12 flex justify-center items-center"></div>
      )}

      <Clickable file={file} onDirectoryClick={handleDirectoryClick}>
        <div className="flex-none text-gray-400 ml-6 mr-4 text-lg pl-3 py-3">
          {file.isFile ? (
            file.isSymlink ? (
              <FileSymlinkIcon className="h-5 w-5" />
            ) : file.isArchiveType() ? (
              <FileArchiveIcon className="h-5 w-5" />
            ) : (
              <FileIcon className="h-5 w-5" />
            )
          ) : isParentDir ? (
            // Special icon for parent directory
            <ArrowUpIcon className="h-5 w-5 text-yellow-600" />
          ) : (
            <FolderIcon className="h-5 w-5" />
          )}
        </div>

        <div className="flex-1 py-3 truncate">
          {isParentDir ? "Parent Directory" : file.name}
        </div>

        {file.isFile && (
          <div className="w-1/6 text-right mr-4 hidden sm:block py-3 text-gray-500">
            {formatFileSize(file.size)}
          </div>
        )}

        {/* Don't show date for parent directory */}
        {!isParentDir && (
          <div
            className="w-1/5 text-right mr-4 hidden md:block py-3 text-gray-500"
            title={file.modifiedAt.toString()}
          >
            {Math.abs(differenceInHours(file.modifiedAt, new Date())) > 48
              ? format(file.modifiedAt, 'MMM do, yyyy h:mma')
              : formatDistanceToNow(file.modifiedAt, { addSuffix: true })}
          </div>
        )}
      </Clickable>

      {/* Don't show dropdown menu for parent directory */}
      {!isParentDir && (
        <FileDropdownMenu
          file={file}
          onActionComplete={(action) => {
            if (onAction) {
              onAction(action, action === 'delete' ? [file.name] : undefined)
            }
          }}
        />
      )}
    </div>
  )
}

// Using memo to prevent unnecessary re-renders
export default memo(FileObjectRow)