'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import updateStartupVariable from '@/api/server/startup/updateStartupVariable'

export default function ServerJarRow() {
  const { server } = useServerStore()
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFocused, setIsFocused] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Fetch startup variables using the hook
  const { data: startupData, mutate: mutateStartup } = getServerStartup(
    server?.uuid || ''
  )

  // Find the SERVER_JARFILE variable
  const serverJarVariable = startupData?.variables?.find(
    (variable) => variable.envVariable === 'SERVER_JARFILE'
  )

  // Initialize value when startup data becomes available
  useEffect(() => {
    if (serverJarVariable) {
      setValue(
        serverJarVariable.serverValue || serverJarVariable.defaultValue || ''
      )
    }
  }, [serverJarVariable])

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

  const handleValueChange = (newValue: string) => {
    setValue(newValue)
    setError(null)

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    // Set new timeout to save after 750ms of inactivity
    timeoutRef.current = setTimeout(() => {
      handleSave(newValue)
    }, 750)
  }

  const handleSave = async (newValue: string) => {
    if (!server?.uuid || !serverJarVariable || !newValue.trim()) return

    try {
      setLoading(true)
      setError(null)

      await updateStartupVariable(
        server.uuid,
        'SERVER_JARFILE',
        newValue.trim()
      )

      // Update the cache
      mutateStartup()

      toast.success('Server JAR file updated')
    } catch (error: unknown) {
      console.error(error)

      // Extract detailed error message from the response
      let errorMessage = 'Failed to update server JAR file'

      if (error && typeof error === 'object' && 'response' in error) {
        try {
          const errorResponse = error as {
            response?: {
              data?: {
                errors?: Array<{ detail?: string }>
              }
            }
          }
          const errorData = errorResponse.response?.data
          if (errorData && errorData.errors && errorData.errors.length > 0) {
            const firstError = errorData.errors[0]
            errorMessage = firstError.detail || errorMessage
          }
        } catch {
          // If parsing fails, use a generic message
          const errorObj = error as { message?: string }
          errorMessage = errorObj.message || 'An error occurred while updating'
        }
      }

      setError(errorMessage)
      // Don't reset the value on error - let user fix their mistake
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

  // Don't render if SERVER_JARFILE variable doesn't exist
  if (!serverJarVariable) {
    return null
  }

  return (
    <tr className="border-b odd:bg-muted/20">
      <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
        Server JAR File
      </th>
      <td className="px-4 relative">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              value={value}
              onChange={(e) => handleValueChange(e.target.value)}
              onFocus={handleFocus}
              onBlur={handleBlur}
              disabled={loading}
              className="flex-1 pr-8"
              placeholder={serverJarVariable.defaultValue || 'server.jar'}
            />
            {loading && (
              <div className="absolute right-6 top-1/2 -translate-y-1/2">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </td>
      <td className="p-4 w-8"></td>
    </tr>
  )
}
