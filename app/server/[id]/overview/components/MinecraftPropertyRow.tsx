'use client'

import { useState, useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import useSWR from 'swr'
import loadDirectory, { FileObject } from '@/api/server/files/loadDirectory'
import getFileContents from '@/api/server/files/getFileContents'
import saveFileContents from '@/api/server/files/saveFileContents'

interface MinecraftPropertyRowProps {
  property: string
  label: string
  placeholder?: string
  className?: string
}

export default function MinecraftPropertyRow({
  property,
  label,
  placeholder,
  className,
}: MinecraftPropertyRowProps) {
  const { server } = useServerStore()
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [fileExists, setFileExists] = useState(false)
  const [propertyExists, setPropertyExists] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Check if server.properties exists
  const { data: directoryData } = useSWR(
    server?.uuid ? [`directory-${server.uuid}`, '/'] : null,
    async ([, path]) => {
      if (!server?.uuid) return null
      return loadDirectory(server.uuid, path)
    }
  )

  // Fetch file contents when directory data is available
  const { data: fileContent, mutate: mutateFile } = useSWR(
    server?.uuid && fileExists
      ? [`file-${server.uuid}`, '/server.properties']
      : null,
    async ([, path]) => {
      if (!server?.uuid) return null
      return getFileContents(server.uuid, path)
    }
  )

  // Check if server.properties exists in the directory
  useEffect(() => {
    if (directoryData) {
      const serverPropertiesExists = directoryData.some(
        (file: FileObject) => file.name === 'server.properties' && file.isFile
      )
      setFileExists(serverPropertiesExists)
    }
  }, [directoryData])

  // Parse the property value from file contents and check if property exists
  useEffect(() => {
    if (fileContent) {
      const lines = fileContent.split('\n')
      const propertyLine = lines.find(
        (line: string) =>
          line.startsWith(`${property}=`) && !line.startsWith('#')
      )

      if (propertyLine) {
        const propertyValue = propertyLine.split('=')[1]?.trim() || ''
        setValue(propertyValue)
        setPropertyExists(true)
      } else {
        setPropertyExists(false)
      }
    }
  }, [fileContent, property])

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
    if (!server?.uuid || !fileExists || !fileContent) return

    try {
      setLoading(true)

      const lines = fileContent.split('\n')
      let propertyFound = false

      // Update existing property or add new one
      const updatedLines = lines.map((line: string) => {
        if (line.startsWith(`${property}=`) && !line.startsWith('#')) {
          propertyFound = true
          return `${property}=${newValue}`
        }
        return line
      })

      // If property wasn't found, add it
      if (!propertyFound) {
        updatedLines.push(`${property}=${newValue}`)
      }

      const updatedContent = updatedLines.join('\n')

      await saveFileContents(server.uuid, '/server.properties', updatedContent)

      // Update the cache
      mutateFile(updatedContent, false)

      toast.success(`${label} updated`)
    } catch (err) {
      console.error(err)
      toast.error(`Failed to update ${label.toLowerCase()}`)
      // Reset to original value on error
      if (fileContent) {
        const lines = fileContent.split('\n')
        const propertyLine = lines.find(
          (line: string) =>
            line.startsWith(`${property}=`) && !line.startsWith('#')
        )
        if (propertyLine) {
          setValue(propertyLine.split('=')[1]?.trim() || '')
        }
      }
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

  // Don't render if server.properties doesn't exist OR if the property doesn't exist in the file
  if (!fileExists || !propertyExists) {
    return null
  }

  return (
    <tr className={`border-b ${className}`}>
      <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
        {label}
      </th>
      <td className="px-4 relative">
        <div className="flex items-center gap-2">
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => handleValueChange(e.target.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            disabled={loading}
            className="flex-1 pr-8"
            placeholder={placeholder}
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
