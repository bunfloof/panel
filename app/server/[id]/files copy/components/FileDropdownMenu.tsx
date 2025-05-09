'use client'

import { useRef, useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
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

// API imports
import deleteFiles from '@/api/server/files/deleteFiles'
import copyFile from '@/api/server/files/copyFile'
import getFileDownloadUrl from '@/api/server/files/getFileDownloadUrl'
import compressFiles from '@/api/server/files/compressFiles'
import decompressFiles from '@/api/server/files/decompressFiles'

type ModalType = 'rename' | 'move' | 'chmod'
type ActionType = 'delete' | 'update' | 'move'

interface DropdownItemProps {
  icon: React.ReactNode
  children: React.ReactNode
  onClick?: () => void
  danger?: boolean
}

function DropdownItem({ icon, children, onClick, danger }: DropdownItemProps) {
  return (
    <DropdownMenuItem
      onClick={onClick}
      className={`flex items-center space-x-2 cursor-pointer px-3 py-2 ${
        danger ? 'text-red-600 hover:text-red-700 hover:bg-red-50' : ''
      }`}
    >
      {icon}
      <span>{children}</span>
    </DropdownMenuItem>
  )
}

interface FileDropdownMenuProps {
  file: FileObject
  onActionComplete?: (action: ActionType, fileNames?: string[]) => void
}

export default function FileDropdownMenu({
  file,
  onActionComplete,
}: FileDropdownMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [showSpinner, setShowSpinner] = useState(false)
  const [modal, setModal] = useState<ModalType | null>(null)
  const [showConfirmation, setShowConfirmation] = useState(false)

  const params = useParams<{ id: string }>()
  const serverId = params.id

  const { directory, setSelectedFiles } = useFilesStore()

  // Listen for the custom right-click event to open the dropdown
  useEffect(() => {
    const handleContextMenu = (e: CustomEvent) => {
      if (triggerRef.current) {
        // Trigger the dropdown menu
        triggerRef.current.click()
      }
    }

    window.addEventListener(
      `pterodactyl:files:ctx:${file.key}` as any,
      handleContextMenu as any
    )

    return () => {
      window.removeEventListener(
        `pterodactyl:files:ctx:${file.key}` as any,
        handleContextMenu as any
      )
    }
  }, [file.key])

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
      <Dialog open={showConfirmation} onOpenChange={setShowConfirmation}>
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
          onOpenChange={() => setModal(null)}
          files={[{ file: file.name, mode: file.modeBits }]}
          onComplete={() => {
            if (onActionComplete) onActionComplete('update')
          }}
        />
      ) : modal ? (
        <RenameFileModal
          open={true}
          onOpenChange={() => setModal(null)}
          files={[file.name]}
          useMoveTerminology={modal === 'move'}
          onComplete={() => {
            if (onActionComplete)
              onActionComplete(modal === 'move' ? 'move' : 'update')
          }}
        />
      ) : null}

      {/* Dropdown Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          className="px-4 py-2 hover:text-gray-700 relative"
        >
          <MoreHorizontalIcon />

          {/* Spinner overlay when operations are in progress */}
          {showSpinner && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
              <Spinner />
            </div>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownItem
            icon={<PencilIcon className="h-4 w-4" />}
            onClick={() => setModal('rename')}
          >
            Rename
          </DropdownItem>

          <DropdownItem
            icon={<ArrowUpIcon className="h-4 w-4" />}
            onClick={() => setModal('move')}
          >
            Move
          </DropdownItem>

          <DropdownItem
            icon={<FileCodeIcon className="h-4 w-4" />}
            onClick={() => setModal('chmod')}
          >
            Permissions
          </DropdownItem>

          {file.isFile && (
            <DropdownItem
              icon={<CopyIcon className="h-4 w-4" />}
              onClick={doCopy}
            >
              Copy
            </DropdownItem>
          )}

          {file.isArchiveType() ? (
            <DropdownItem
              icon={<BoxIcon className="h-4 w-4" />}
              onClick={doUnarchive}
            >
              Unarchive
            </DropdownItem>
          ) : (
            <DropdownItem
              icon={<ArchiveIcon className="h-4 w-4" />}
              onClick={doArchive}
            >
              Archive
            </DropdownItem>
          )}

          {file.isFile && (
            <DropdownItem
              icon={<DownloadIcon className="h-4 w-4" />}
              onClick={doDownload}
            >
              Download
            </DropdownItem>
          )}

          <DropdownItem
            icon={<TrashIcon className="h-4 w-4" />}
            onClick={() => setShowConfirmation(true)}
            danger
          >
            Delete
          </DropdownItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
