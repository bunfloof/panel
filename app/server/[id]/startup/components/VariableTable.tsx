'use client'

import { useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { ServerEggVariable } from '@/api/server/types'
import updateStartupVariable from '@/api/server/startup/updateStartupVariable'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface VariableTableProps {
  variables: ServerEggVariable[]
  serverId: string
  onVariableUpdated: () => void
}

export default function VariableTable({
  variables,
  serverId,
  onVariableUpdated,
}: VariableTableProps) {
  return (
    <div className="w-full overflow-hidden border rounded-lg">
      {/* Table header - hidden on mobile */}
      <div className="hidden md:grid md:grid-cols-12 bg-muted/70 px-4 py-3 border-b">
        <div className="font-medium col-span-4">Name</div>
        <div className="font-medium col-span-8">Value</div>
      </div>

      {/* Table body */}
      <div className="divide-y">
        {variables.map((variable) => (
          <VariableRow
            key={variable.envVariable}
            variable={variable}
            serverId={serverId}
            onVariableUpdated={onVariableUpdated}
          />
        ))}
      </div>
    </div>
  )
}

interface VariableRowProps {
  variable: ServerEggVariable
  serverId: string
  onVariableUpdated: () => void
}

function VariableRow({
  variable,
  serverId,
  onVariableUpdated,
}: VariableRowProps) {
  const [loading, setLoading] = useState(false)
  const [value, setValue] = useState(
    variable.serverValue || variable.defaultValue
  )
  const [error, setError] = useState<string | null>(null)
  const inputTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [isFocused, setIsFocused] = useState(false)

  // Check if variable should use a switch (boolean or 0/1)
  const useSwitch = variable.rules.some(
    (v) =>
      v === 'boolean' ||
      v === 'in:0,1' ||
      v === 'in:1,0' ||
      v === 'in:true,false' ||
      v === 'in:false,true'
  )

  // Check if variable is a string switch
  const isStringSwitch = variable.rules.some((v) => v === 'string')

  // Get select values if variable has in:value1,value2,... rule
  const selectValues =
    variable.rules
      .find((v) => v.startsWith('in:'))
      ?.replace('in:', '')
      .split(',') || []

  // Only show select if it's not already covered by switch and has options
  const showSelect = !useSwitch && selectValues.length > 0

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
      if (inputTimeoutRef.current) {
        clearTimeout(inputTimeoutRef.current)
      }
    }
  }, [])

  const handleInputChange = (newValue: string) => {
    setValue(newValue)
    setError(null)

    // Don't auto-save for switches and selects
    if (useSwitch || showSelect) return

    // Clear existing timeout if there is one
    if (inputTimeoutRef.current) {
      clearTimeout(inputTimeoutRef.current)
    }

    // Set a new timeout to save after 750ms of inactivity
    inputTimeoutRef.current = setTimeout(() => {
      handleValueChange(newValue)
    }, 750)
  }

  const handleValueChange = async (newValue: string) => {
    if (!variable.isEditable) return

    try {
      setLoading(true)
      setError(null)
      await updateStartupVariable(serverId, variable.envVariable, newValue)
      toast.success(`Updated ${variable.name}`)
      onVariableUpdated()
    } catch (error: unknown) {
      console.error(error)

      // Extract detailed error message from the response
      let errorMessage = 'Failed to update variable'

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
    } finally {
      setLoading(false)
    }
  }

  const handleSwitchChange = (checked: boolean) => {
    if (!variable.isEditable) return

    let newValue: string
    if (isStringSwitch) {
      newValue = checked ? 'true' : 'false'
    } else {
      newValue = checked ? '1' : '0'
    }

    handleValueChange(newValue)
  }

  const handleFocus = () => {
    setIsFocused(true)
  }

  const handleBlur = () => {
    setIsFocused(false)
  }

  return (
    <div className="p-4 bg-primary-foreground">
      {/* Mobile: Stacked layout */}
      <div className="block md:hidden space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-medium">{variable.name}</div>
          {!variable.isEditable && (
            <Badge variant="outline" className="text-xs">
              Read Only
            </Badge>
          )}
        </div>

        <div className="relative">
          <div className="flex items-center gap-2">{renderInputControl()}</div>
          {loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>

        {error && <p className="text-xs text-destructive mt-1">{error}</p>}

        <div className="text-sm text-muted-foreground">
          {variable.description}
        </div>
        <div className="text-xs text-muted-foreground">
          <span className="font-medium">ENV:</span> {variable.envVariable}
        </div>
      </div>

      {/* Desktop: Table layout */}
      <div className="hidden md:grid md:grid-cols-12 md:gap-4">
        <div className="flex flex-col col-span-4">
          <div className="flex items-center gap-2">
            <span>{variable.name}</span>
            {!variable.isEditable && (
              <Badge variant="outline" className="text-xs">
                Read Only
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground mt-1">
            ENV: {variable.envVariable}
          </span>
        </div>

        <div className="space-y-2 col-span-8">
          <div className="relative">
            {renderInputControl()}
            {loading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="text-sm text-muted-foreground">
            {variable.description}
          </div>
        </div>
      </div>
    </div>
  )

  function renderInputControl() {
    if (useSwitch) {
      return (
        <Switch
          disabled={loading || !variable.isEditable}
          checked={isStringSwitch ? value === 'true' : value === '1'}
          onCheckedChange={handleSwitchChange}
        />
      )
    }

    if (showSelect) {
      return (
        <Select
          disabled={loading || !variable.isEditable}
          value={value}
          onValueChange={(val) => {
            setValue(val)
            handleValueChange(val)
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder={variable.defaultValue} />
          </SelectTrigger>
          <SelectContent>
            {selectValues.map((val) => (
              <SelectItem key={val} value={val}>
                {val}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }

    return (
      <Input
        ref={inputRef}
        className="w-full pr-8" // Add padding for the spinner
        disabled={loading || !variable.isEditable}
        value={value || ''}
        placeholder={variable.defaultValue || ''}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    )
  }
}
