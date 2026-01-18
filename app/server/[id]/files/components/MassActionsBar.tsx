'use client'

import { useState, useEffect } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useFilesStore } from '@/stores/filesStore'
import { compressFiles, deleteFiles } from '@/api/server/files'
import { Transition } from '@headlessui/react'
import MoveFileModal from './MoveFileModal'

type ActionType = 'delete' | 'move' | 'update'

interface MassActionsBarProps {
  onActionComplete?: (action: ActionType, files: string[]) => void
}

export default function MassActionsBar({
  onActionComplete,
}: MassActionsBarProps) {
  const [showConfirmDelete, setShowConfirmDelete] = useState(false)
  const [showMoveModal, setShowMoveModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingMessage, setLoadingMessage] = useState('')
  const [isDesktop, setIsDesktop] = useState(false)

  const { server } = useServerStore()
  const serverId = server?.uuid as string
  const { isOpen: sidebarOpen, isClient } = useSidebarStore()

  const { directory, selectedFiles, setSelectedFiles } = useFilesStore()

  // Track desktop state for sidebar offset calculation
  useEffect(() => {
    const checkDesktop = () => {
      setIsDesktop(window.innerWidth >= 768)
    }

    if (isClient) {
      checkDesktop()
      window.addEventListener('resize', checkDesktop)
      return () => window.removeEventListener('resize', checkDesktop)
    }
  }, [isClient])

  // Calculate left offset to center within content area (accounting for sidebar)
  const sidebarOffset = isClient && sidebarOpen && isDesktop ? '16rem' : '0'

  // Don't show if no files are selected
  if (selectedFiles.length === 0) {
    return null
  }

  const handleArchive = async () => {
    setLoading(true)
    setLoadingMessage('Archiving files...')

    try {
      await compressFiles(serverId, directory, selectedFiles)
      setSelectedFiles([])

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('update', selectedFiles)
      }
    } catch (error) {
      console.error('Failed to archive files:', error)
    } finally {
      setLoading(false)
      setLoadingMessage('')
    }
  }

  const handleDelete = async () => {
    setShowConfirmDelete(false)
    setLoading(true)
    setLoadingMessage('Deleting files...')

    try {
      // Store selected files before we reset them
      const filesToDelete = [...selectedFiles]

      await deleteFiles(serverId, directory, selectedFiles)
      setSelectedFiles([])

      // Trigger callback with action type
      if (onActionComplete) {
        onActionComplete('delete', filesToDelete)
      }
    } catch (error) {
      console.error('Failed to delete files:', error)
    } finally {
      setLoading(false)
      setLoadingMessage('')
    }
  }

  return (
    <>
      {/* Loading overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="rounded-lg text-center">
            <Spinner size="lg" className="mx-auto mb-4 text-neutral-300" />
            <p className="text-neutral-300">{loadingMessage}</p>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      <Dialog open={showConfirmDelete} onOpenChange={setShowConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Files</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-semibold text-foreground">
                {selectedFiles.length}{' '}
                {selectedFiles.length === 1 ? 'file' : 'files'}
              </span>
              ? This is a permanent action and the files cannot be recovered.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-40 overflow-y-auto">
            <ul className="list-disc pl-5 space-y-1 text-sm">
              {selectedFiles.slice(0, 15).map((file) => (
                <li key={file}>{file}</li>
              ))}
              {selectedFiles.length > 15 && (
                <li>and {selectedFiles.length - 15} others</li>
              )}
            </ul>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowConfirmDelete(false)}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move files modal */}
      {showMoveModal && (
        <MoveFileModal
          open={showMoveModal}
          onOpenChange={setShowMoveModal}
          files={selectedFiles}
          onComplete={() => {
            if (onActionComplete) {
              onActionComplete('move', selectedFiles)
            }
          }}
        />
      )}

      {/* Floating action bar */}
      <div
        className="pointer-events-none fixed bottom-0 right-0 flex justify-center z-40 transition-all duration-300 ease-in-out"
        style={{ left: sidebarOffset }}
      >
        <Transition
          show={selectedFiles.length > 0}
          enter="transition ease-out duration-200"
          enterFrom="opacity-0 translate-y-4"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-150"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-4"
        >
          <div className="pointer-events-auto mb-6">
            <div className="flex items-center space-x-3 bg-black/80 backdrop-blur-sm rounded-lg p-4 shadow-lg">
              <Button
                variant="secondary"
                onClick={() => setShowMoveModal(true)}
              >
                Move
              </Button>

              <Button variant="secondary" onClick={handleArchive}>
                Archive
              </Button>

              <Button
                variant="destructive"
                onClick={() => setShowConfirmDelete(true)}
              >
                Delete
              </Button>
            </div>
          </div>
        </Transition>
      </div>
    </>
  )
}
