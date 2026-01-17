'use client'

import { memo, useCallback, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  FileIcon,
  FolderIcon,
  FileArchiveIcon,
  FileSymlinkIcon,
  ArrowUpIcon,
  PencilIcon,
  FileCodeIcon,
  CopyIcon,
  BoxIcon,
  ArchiveIcon,
  DownloadIcon,
  TrashIcon,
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
import { Button } from '@/components/ui/button'
import RenameFileModal from './RenameFileModal'
import ChmodFileModal from './ChmodFileModal'
import MoveFileModal from './MoveFileModal'

// API imports
import deleteFiles from '@/api/server/files/deleteFiles'
import copyFile from '@/api/server/files/copyFile'
import getFileDownloadUrl from '@/api/server/files/getFileDownloadUrl'
import compressFiles from '@/api/server/files/compressFiles'
import decompressFiles from '@/api/server/files/decompressFiles'

interface ClickableProps {
  file: FileObject
  children: React.ReactNode
  onDirectoryClick: (directoryPath: string) => void
}

// Wrapper component that makes file/folder names clickable
const Clickable = memo(
  ({ file, children, onDirectoryClick }: ClickableProps) => {
    const params = useParams<{ id: string }>()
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
      return (
        <div className="flex flex-1 w-0 items-center px-2 py-2 overflow-hidden cursor-default">
          {children}
        </div>
      )
    }

    // Using path parameters for files, query parameters for directories
    const path = encodePathSegments(join(directory, file.name))

    if (file.isFile) {
      return (
        <Link
          href={`/server/${params?.id}/files/edit?dir=${path}`}
          className="flex flex-1 w-0 items-center px-2 py-2 overflow-hidden"
        >
          {children}
        </Link>
      )
    }

    return (
      <div
        onClick={handleClick}
        className="flex flex-1 w-0 items-center px-2 py-2  cursor-pointer overflow-hidden"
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
  const serverId = params?.id

  // Check if this is a parent directory entry (indicated by '..' name)
  const isParentDir = file.name === '..'

  // State for context menu actions
  const [showRenameModal, setShowRenameModal] = useState(false)
  const [showMoveModal, setShowMoveModal] = useState(false)
  const [showChmodModal, setShowChmodModal] = useState(false)
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false)

  // Handle directory navigation
  const handleDirectoryClick = useCallback(
    (newPath: string) => {
      // Handle parent directory navigation specially
      if (isParentDir) {
        const parentPath = dirname(directory)
        setDirectory(parentPath)
        router.push(
          `/server/${serverId}/files?dir=${encodePathSegments(parentPath)}`
        )
        return
      }

      // Set new directory in store first for immediate UI update
      setDirectory(newPath)

      // Navigate to the new URL
      router.push(
        `/server/${serverId}/files?dir=${encodePathSegments(newPath)}`
      )
    },
    [directory, isParentDir, router, serverId, setDirectory]
  )

  // Helper to open modals with delay to allow context menu to close
  const openModal = (modalSetter: (value: boolean) => void) => {
    // Add delay to allow context menu to close naturally
    setTimeout(() => {
      modalSetter(true)
    }, 50)
  }

  // Helper to open confirmation dialog with delay to allow context menu to close
  const openConfirmation = () => {
    // Add delay to allow context menu to close naturally
    setTimeout(() => {
      setShowDeleteConfirmation(true)
    }, 50)
  }

  // Modal close handlers with proper cleanup
  const handleModalClose = (modalSetter: (value: boolean) => void) => {
    modalSetter(false)
    // Ensure proper cleanup when modal closes
    document.body.style.pointerEvents = ''
  }

  // Operations - no need to manually close context menu, just perform actions
  const doCopy = async () => {
    if (!serverId) return

    try {
      await copyFile(serverId, join(directory, file.name))

      // Trigger callback with action type
      if (onAction) {
        onAction('update')
      }
    } catch (error) {
      console.error('Failed to copy file', error)
    }
  }

  const doDownload = async () => {
    if (!serverId) return

    try {
      const url = await getFileDownloadUrl(serverId, join(directory, file.name))

      // Open in a new tab or download directly
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (error) {
      console.error('Failed to get download URL', error)
    }
  }

  const doArchive = async () => {
    if (!serverId) return

    try {
      await compressFiles(serverId, directory, [file.name])

      // Trigger callback with action type
      if (onAction) {
        onAction('update')
      }
    } catch (error) {
      console.error('Failed to compress file', error)
    }
  }

  const doUnarchive = async () => {
    if (!serverId) return

    try {
      await decompressFiles(serverId, directory, file.name)

      // Trigger callback with action type
      if (onAction) {
        onAction('update')
      }
    } catch (error) {
      console.error('Failed to decompress file', error)
    }
  }

  const doDeletion = async () => {
    setShowDeleteConfirmation(false)

    if (!serverId) return

    try {
      await deleteFiles(serverId, directory, [file.name])

      // Trigger callback with action type
      if (onAction) {
        onAction('delete', [file.name])
      }
    } catch (error) {
      console.error('Failed to delete file', error)
    }
  }

  // Create file row content - exactly matching Pterodactyl's structure
  const fileRowContent = (
    <>
      {!isParentDir ? (
        <FileActionCheckbox name={file.name} />
      ) : (
        <div className="w-12 flex justify-center items-center"></div>
      )}

      <Clickable file={file} onDirectoryClick={handleDirectoryClick}>
        <div className="flex-none text-muted-foreground mr-2 text-lg">
          {file.isFile ? (
            file.isSymlink ? (
              <FileSymlinkIcon className="h-5 w-5" />
            ) : file.isArchiveType() ? (
              <FileArchiveIcon className="h-5 w-5" />
            ) : (
              <FileIcon className="h-5 w-5" />
            )
          ) : isParentDir ? (
            <ArrowUpIcon className="h-5 w-5 text-yellow-600" />
          ) : (
            <FolderIcon className="h-5 w-5" />
          )}
        </div>

        {/* File name with proper truncation */}
        <div className="flex-1 truncate text-sm">
          {isParentDir ? 'Parent Directory' : file.name}
        </div>
      </Clickable>

      {/* Size Column - always render for alignment */}
      <div className="w-24 text-right text-sm text-muted-foreground px-2 hidden sm:block shrink-0">
        {file.isFile ? formatFileSize(file.size) : '-'}
      </div>

      {/* Modified Column - always render for alignment */}
      <div
        className="w-48 text-right text-sm text-muted-foreground px-2 hidden md:block shrink-0"
        title={!isParentDir ? file.modifiedAt.toString() : undefined}
      >
        {!isParentDir
          ? Math.abs(differenceInHours(file.modifiedAt, new Date())) > 48
            ? format(file.modifiedAt, 'MMM do, yyyy h:mma')
            : formatDistanceToNow(file.modifiedAt, { addSuffix: true })
          : '-'}
      </div>

      {!isParentDir && (
        <FileDropdownMenu
          file={file}
          onActionComplete={(action, fileNames) => {
            if (onAction) {
              onAction(
                action,
                fileNames || (action === 'delete' ? [file.name] : undefined)
              )
            }
          }}
        />
      )}
    </>
  )

  // If this is a parent directory, don't wrap it in context menu
  if (isParentDir) {
    return (
      <div
        className="flex items-center w-full border-b last:border-b-0 hover:bg-muted cursor-pointer overflow-hidden group"
        data-name={file.name}
      >
        {fileRowContent}
      </div>
    )
  }

  return (
    <>
      {/* Modals and Dialogs for Context Menu */}
      {showRenameModal && (
        <RenameFileModal
          open={showRenameModal}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose(setShowRenameModal)
            }
          }}
          files={[file.name]}
          useMoveTerminology={false}
          onComplete={() => {
            if (onAction) onAction('update')
            handleModalClose(setShowRenameModal)
          }}
        />
      )}

      {showMoveModal && (
        <MoveFileModal
          open={showMoveModal}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose(setShowMoveModal)
            }
          }}
          files={[file.name]}
          onComplete={() => {
            if (onAction) onAction('move')
            handleModalClose(setShowMoveModal)
          }}
        />
      )}

      {showChmodModal && (
        <ChmodFileModal
          open={showChmodModal}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose(setShowChmodModal)
            }
          }}
          files={[{ file: file.name, mode: file.modeBits }]}
          onComplete={() => {
            if (onAction) onAction('update')
            handleModalClose(setShowChmodModal)
          }}
        />
      )}

      <Dialog
        open={showDeleteConfirmation}
        onOpenChange={(open) => {
          setShowDeleteConfirmation(open)
          if (!open) {
            // Ensure proper cleanup when dialog closes
            document.body.style.pointerEvents = ''
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {file.isFile ? 'File' : 'Directory'}
            </DialogTitle>
            <DialogDescription>
              You will not be able to recover the contents of{' '}
              <span className="font-semibold">{file.name}</span> once deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteConfirmation(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDeletion}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Context Menu */}
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            className="flex items-center w-full border-b last:border-b-0 hover:bg-muted cursor-pointer overflow-hidden group"
            data-name={file.name}
          >
            {fileRowContent}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent
          className="w-56"
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <ContextMenuItem
            onClick={() => openModal(setShowRenameModal)}
            className="flex items-center gap-2"
          >
            <PencilIcon className="h-4 w-4" />
            <span>Rename</span>
          </ContextMenuItem>

          <ContextMenuItem
            onClick={() => openModal(setShowMoveModal)}
            className="flex items-center gap-2"
          >
            <ArrowUpIcon className="h-4 w-4" />
            <span>Move</span>
          </ContextMenuItem>

          <ContextMenuItem
            onClick={() => openModal(setShowChmodModal)}
            className="flex items-center gap-2"
          >
            <FileCodeIcon className="h-4 w-4" />
            <span>Permissions</span>
          </ContextMenuItem>

          {file.isFile && (
            <ContextMenuItem
              onClick={doCopy}
              className="flex items-center gap-2"
            >
              <CopyIcon className="h-4 w-4" />
              <span>Copy</span>
            </ContextMenuItem>
          )}

          {file.isArchiveType() ? (
            <ContextMenuItem
              onClick={doUnarchive}
              className="flex items-center gap-2"
            >
              <BoxIcon className="h-4 w-4" />
              <span>Unarchive</span>
            </ContextMenuItem>
          ) : (
            <ContextMenuItem
              onClick={doArchive}
              className="flex items-center gap-2"
            >
              <ArchiveIcon className="h-4 w-4" />
              <span>Archive</span>
            </ContextMenuItem>
          )}

          {file.isFile && (
            <ContextMenuItem
              onClick={doDownload}
              className="flex items-center gap-2"
            >
              <DownloadIcon className="h-4 w-4" />
              <span>Download</span>
            </ContextMenuItem>
          )}

          <ContextMenuItem
            onClick={openConfirmation}
            className="flex items-center gap-2 text-red-600 hover:text-red-700 data-[highlighted]:text-red-700 data-[highlighted]:bg-red-50"
          >
            <TrashIcon className="h-4 w-4" />
            <span>Delete</span>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </>
  )
}

// Using memo to prevent unnecessary re-renders
export default memo(FileObjectRow)
