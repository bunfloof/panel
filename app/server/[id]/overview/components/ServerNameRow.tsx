'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { httpErrorToHuman } from '@/api/http'
import renameServer from '@/api/server/settings/renameServer'

export default function ServerNameRow() {
  const { server, setServer } = useServerStore()
  const [name, setName] = useState(server?.name || '')
  const [loading, setLoading] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Initialize name when server data becomes available
  useEffect(() => {
    if (server?.name) {
      setName(server.name)
    }
  }, [server?.name])

  // Restore focus after saving if the input was focused before
  useEffect(() => {
    if (!loading && isFocused && inputRef.current) {
      // Use setTimeout to ensure focus happens after React rendering is complete
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus()
        }
      }, 0)
    }
  }, [loading, isFocused])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  const handleNameChange = (value: string) => {
    setName(value)

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Set new timeout to save after 750ms of inactivity
    timeoutRef.current = setTimeout(() => {
      handleSave(value)
    }, 750)
  }

  const handleSave = async (newName: string) => {
    if (!server || !newName.trim() || newName === server.name) return

    try {
      setLoading(true)
      await renameServer(server.uuid, newName.trim(), server.description || '')

      // Update the store
      setServer({
        ...server,
        name: newName.trim(),
      })

      toast.success('Server name updated')
    } catch (err) {
      console.error(err)
      toast.error(httpErrorToHuman(err))
      // Reset to original name on error
      setName(server.name || '')
    } finally {
      setLoading(false)
    }
  }

  const handleFocus = () => {
    setIsFocused(true)
  }

  const handleBlur = () => {
    setIsFocused(false)
  }

  return (
    <tr className="border-b odd:bg-muted/20">
      <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
        Server Name
      </th>
      <td className="px-4 relative">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            disabled={loading}
            className="flex-1 pr-8"
            placeholder={name ? undefined : 'Enter server name'}
          />
          {loading && (
            <div className="absolute right-6 top-1/2 -translate-y-1/2">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      </td>
      <td className="p-4 w-8"></td>
    </tr>
  )
}
