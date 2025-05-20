'use client'

import { useState, useEffect, useRef } from 'react'
import { NetworkIcon, CopyIcon } from 'lucide-react'
import { Allocation } from '@/api/server/getServer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useServerStore } from '@/stores/serverStore'
import {
  setServerAllocationNotes,
  setPrimaryServerAllocation,
} from '@/api/server/network'
import { toast } from 'sonner'
import { DeleteAllocationButton } from './DeleteAllocationButton'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'

interface AllocationRowProps {
  allocation: Allocation
  onUpdated: (id: number) => void
  onAllocationDeleted: (deletedId: number) => void
}

export function AllocationRow({
  allocation,
  onUpdated,
  onAllocationDeleted,
}: AllocationRowProps) {
  const [notes, setNotes] = useState(allocation.notes || '')
  const [isSaving, setIsSaving] = useState(false)
  const [isSettingPrimary, setIsSettingPrimary] = useState(false)
  const { server } = useServerStore()
  const notesTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // When allocation changes, update the notes state
  useEffect(() => {
    setNotes(allocation.notes || '')
  }, [allocation.notes])

  const handleNotesChange = (newNotes: string) => {
    setNotes(newNotes)

    // Clear existing timeout if there is one
    if (notesTimeoutRef.current) {
      clearTimeout(notesTimeoutRef.current)
    }

    // Set a new timeout to save after 750ms of inactivity
    notesTimeoutRef.current = setTimeout(() => {
      saveNotes(newNotes)
    }, 750)
  }

  const saveNotes = async (notesToSave: string) => {
    if (!server) return

    setIsSaving(true)
    try {
      await setServerAllocationNotes(server.uuid, allocation.id, notesToSave)
      toast.success('Allocation notes saved')
      // No need to call onUpdated for notes changes
    } catch (error) {
      console.error(error)
      toast.error('Failed to save allocation notes')
      // Reset notes to the original value
      setNotes(allocation.notes || '')
    } finally {
      setIsSaving(false)
    }
  }

  const handleMakePrimary = async () => {
    if (!server || allocation.isDefault) return

    setIsSettingPrimary(true)
    try {
      await setPrimaryServerAllocation(server.uuid, allocation.id)
      toast.success('Primary allocation updated')
      // Pass the allocation ID to the parent so it can update the state locally
      onUpdated(allocation.id)
    } catch (error) {
      console.error(error)
      toast.error('Failed to set primary allocation')
    } finally {
      setIsSettingPrimary(false)
    }
  }

  const handleDeletedCallback = () => {
    // Call the parent callback with the ID of the deleted allocation
    onAllocationDeleted(allocation.id)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  }

  return (
    <div className="bg-card border rounded-lg p-4 mb-4">
      <div className="flex flex-col xl:flex-row xl:items-center">
        <div className="flex items-center mb-4 xl:mb-0 xl:w-1/3">
          <div className="w-8 h-8 bg-primary/10 flex items-center justify-center rounded-full mr-3">
            <NetworkIcon className="h-4 w-4 text-primary" />
          </div>

          <div>
            <div className="flex items-center">
              <div
                className="bg-muted px-3 py-1 rounded font-mono text-sm cursor-pointer flex items-center"
                onClick={() =>
                  copyToClipboard(allocation.alias || allocation.ip)
                }
              >
                {allocation.alias || allocation.ip}
                <CopyIcon className="h-3 w-3 ml-2 text-muted-foreground" />
              </div>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {allocation.alias ? 'Hostname' : 'IP Address'}
            </div>
          </div>

          <div className="ml-4">
            <div
              className="bg-muted px-3 py-1 rounded font-mono text-sm cursor-pointer flex items-center"
              onClick={() => copyToClipboard(allocation.port.toString())}
            >
              {allocation.port}
              <CopyIcon className="h-3 w-3 ml-2 text-muted-foreground" />
            </div>
            <div className="text-xs text-muted-foreground mt-1">Port</div>
          </div>
        </div>

        <div className="relative xl:flex-1 xl:mx-4">
          <Textarea
            placeholder="Notes"
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            className="min-h-[60px] resize-none"
          />
          {isSaving && (
            <div className="absolute right-2 top-2">
              <Spinner size="sm" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end mt-4 xl:mt-0 space-x-2 xl:w-1/4">
          {allocation.isDefault ? (
            <Badge className="bg-primary">Primary</Badge>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleMakePrimary}
                disabled={isSettingPrimary}
              >
                {isSettingPrimary ? (
                  <Spinner size="sm" className="mr-2" />
                ) : null}
                Make Primary
              </Button>
              <DeleteAllocationButton
                allocationId={allocation.id}
                onDeleted={handleDeletedCallback}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
