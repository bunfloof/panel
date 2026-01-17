'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { join } from 'path'
import {
  MoreHorizontalIcon,
  PencilIcon,
  ArrowUpIcon,
  FileCodeIcon,
  CopyIcon,
  BoxIcon,
  ArchiveIcon,
  DownloadIcon,
  TrashIcon,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

import { FileObject } from '@/api/server/files'
import { useFilesStore } from '@/stores/filesStore'
import RenameFileModal from './RenameFileModal'
import ChmodFileModal from './ChmodFileModal'
import MoveFileModal from './MoveFileModal'

// API imports
import deleteFiles from '@/api/server/files/deleteFiles'
import copyFile from '@/api/server/files/copyFile'
import getFileDownloadUrl from '@/api/server/files/getFileDownloadUrl'
import compressFiles from '@/api/server/files/compressFiles'
import decompressFiles from '@/api/server/files/decompressFiles'

type ModalType = 'rename' | 'move' | 'chmod'
type ActionType = 'delete' | 'update' | 'move'

interface FileDropdownMenuProps {
  file: FileObject
  onActionComplete?: (action: ActionType, fileNames?: string[]) => void
}

export default function FileDropdownMenu({
  file,
  onActionComplete,
}: FileDropdownMenuProps) {
  const [showSpinner, setShowSpinner] = useState(false)
  const [modal, setModal] = useState<ModalType | null>(null)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  const { server } = useServerStore()
  const serverId = server?.uuid as string

  const { directory } = useFilesStore()

  // Open modal and close dropdown
  const openModal = (modalType: ModalType) => {
    setIsMenuOpen(false) // Close the dropdown menu first
    setTimeout(() => {
      setModal(modalType) // Then open the modal with a small delay
    }, 50)
  }

  // Open confirmation dialog and close dropdown
  const openConfirmation = () => {
    setIsMenuOpen(false) // Close the dropdown menu first
    setTimeout(() => {
      setShowConfirmation(true) // Then open the confirmation dialog with a small delay
    }, 50)
  }

  // Handle modal closing with a clean state reset
  const handleModalClose = () => {
    setModal(null)
    // Small delay to ensure DOM is updated before any re-rendering
    setTimeout(() => {
      // Force a re-render or state update if needed
      if (onActionComplete) {
        onActionComplete('update')
      }
    }, 50)
  }

  // File operations
  const doDeletion = async () => {
    setShowConfirmation(false)
    setShowSpinner(true)

    try {
      await deleteFiles(serverId, directory, [file.name])

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('delete', [file.name])
      }
    } catch (error) {
      console.error('Failed to delete file', error)
    } finally {
      setShowSpinner(false)
    }
  }

  const doCopy = async () => {
    setIsMenuOpen(false) // Close the dropdown first
    setShowSpinner(true)

    try {
      await copyFile(serverId, join(directory, file.name))

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('update')
      }
    } catch (error) {
      console.error('Failed to copy file', error)
    } finally {
      setShowSpinner(false)
    }
  }

  const doDownload = async () => {
    setIsMenuOpen(false) // Close the dropdown first
    setShowSpinner(true)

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
    } finally {
      setShowSpinner(false)
    }
  }

  const doArchive = async () => {
    setIsMenuOpen(false) // Close the dropdown first
    setShowSpinner(true)

    try {
      await compressFiles(serverId, directory, [file.name])

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('update')
      }
    } catch (error) {
      console.error('Failed to compress file', error)
    } finally {
      setShowSpinner(false)
    }
  }

  const doUnarchive = async () => {
    setIsMenuOpen(false) // Close the dropdown first
    setShowSpinner(true)

    try {
      await decompressFiles(serverId, directory, file.name)

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('update')
      }
    } catch (error) {
      console.error('Failed to decompress file', error)
    } finally {
      setShowSpinner(false)
    }
  }

  return (
    <>
      {/* Confirmation Dialog */}
      <Dialog
        open={showConfirmation}
        onOpenChange={(open) => {
          setShowConfirmation(open)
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
              onClick={() => setShowConfirmation(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={doDeletion}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modals */}
      {modal === 'chmod' ? (
        <ChmodFileModal
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose()
              // Ensure proper cleanup when modal closes
              document.body.style.pointerEvents = ''
            }
          }}
          files={[{ file: file.name, mode: file.modeBits }]}
          onComplete={() => {
            if (onActionComplete) onActionComplete('update')
            handleModalClose()
            // Ensure proper cleanup when modal completes
            document.body.style.pointerEvents = ''
          }}
        />
      ) : modal === 'move' ? (
        <MoveFileModal
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose()
              // Ensure proper cleanup when modal closes
              document.body.style.pointerEvents = ''
            }
          }}
          files={[file.name]}
          onComplete={() => {
            if (onActionComplete) onActionComplete('move')
            handleModalClose()
            // Ensure proper cleanup when modal completes
            document.body.style.pointerEvents = ''
          }}
        />
      ) : modal === 'rename' ? (
        <RenameFileModal
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              handleModalClose()
              // Ensure proper cleanup when modal closes
              document.body.style.pointerEvents = ''
            }
          }}
          files={[file.name]}
          useMoveTerminology={false}
          onComplete={() => {
            if (onActionComplete) onActionComplete('update')
            handleModalClose()
            // Ensure proper cleanup when modal completes
            document.body.style.pointerEvents = ''
          }}
        />
      ) : null}

      {/* Dropdown Menu */}
      <div className="w-10 px-2 shrink-0">
        <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 relative"
            >
              <MoreHorizontalIcon className="h-4 w-4" />

              {/* Spinner overlay when operations are in progress */}
              {showSpinner && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                  <Spinner size="sm" />
                </div>
              )}
            </Button>
          </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-56 p-1" // Added p-1 for consistent padding with ContextMenu
          onCloseAutoFocus={(e) => e.preventDefault()} // Prevent focus returning to trigger
        >
          <DropdownMenuItem
            onClick={() => openModal('rename')}
            className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer" // Matching context menu style
          >
            <PencilIcon className="h-4 w-4" />
            <span>Rename</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => openModal('move')}
            className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
          >
            <ArrowUpIcon className="h-4 w-4" />
            <span>Move</span>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => openModal('chmod')}
            className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
          >
            <FileCodeIcon className="h-4 w-4" />
            <span>Permissions</span>
          </DropdownMenuItem>

          {file.isFile && (
            <DropdownMenuItem
              onClick={doCopy}
              className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
            >
              <CopyIcon className="h-4 w-4" />
              <span>Copy</span>
            </DropdownMenuItem>
          )}

          {file.isArchiveType() ? (
            <DropdownMenuItem
              onClick={doUnarchive}
              className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
            >
              <BoxIcon className="h-4 w-4" />
              <span>Unarchive</span>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={doArchive}
              className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
            >
              <ArchiveIcon className="h-4 w-4" />
              <span>Archive</span>
            </DropdownMenuItem>
          )}

          {file.isFile && (
            <DropdownMenuItem
              onClick={doDownload}
              className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer"
            >
              <DownloadIcon className="h-4 w-4" />
              <span>Download</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuItem
            onClick={openConfirmation}
            className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer text-red-600 hover:text-red-700 data-[highlighted]:text-red-700 data-[highlighted]:bg-red-50"
          >
            <TrashIcon className="h-4 w-4" />
            <span>Delete</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}
