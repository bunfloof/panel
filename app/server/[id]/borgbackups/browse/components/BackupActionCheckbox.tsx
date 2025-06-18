'use client'

import { useBackupSelectionStore } from '@/stores/backupSelectionStore'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { CheckedState } from '@radix-ui/react-checkbox'

interface BackupActionCheckboxProps {
  path?: string
  checked?: boolean
  onChange?:
    | ((checked: boolean) => void)
    | ((e: React.ChangeEvent<HTMLInputElement>) => void)
  className?: string
  disabled?: boolean
}

export default function BackupActionCheckbox({
  path,
  checked,
  onChange,
  className,
  disabled = false,
}: BackupActionCheckboxProps) {
  const { selectedItems, appendSelectedItem, removeSelectedItem } =
    useBackupSelectionStore()

  // If path is provided, use the store to check if it's selected
  // Otherwise, use the checked prop directly (for "select all" checkbox)
  const isChecked = path ? selectedItems.includes(path) : checked

  // Handle Shadcn UI Checkbox change
  const handleCheckedChange = (checkedState: CheckedState) => {
    if (disabled) return

    // Convert the CheckedState to a boolean
    const isCheckedNow = checkedState === true

    // If onChange is provided, call it
    if (onChange) {
      // Check if onChange accepts a boolean or an event
      if (onChange.length === 1) {
        // Assume it's a function that accepts a boolean
        try {
          ;(onChange as (checked: boolean) => void)(isCheckedNow)
        } catch (error) {
          console.log(error)
          // If that fails, create a synthetic event (though this is less ideal)
          const syntheticEvent = {
            target: { checked: isCheckedNow },
          } as React.ChangeEvent<HTMLInputElement>

          ;(onChange as (e: React.ChangeEvent<HTMLInputElement>) => void)(
            syntheticEvent
          )
        }
      }
      return
    }

    // Handle local state change for named files
    if (!path) return

    if (isCheckedNow) {
      appendSelectedItem(path)
    } else {
      removeSelectedItem(path)
    }
  }

  return (
    <div className="w-12 flex items-center justify-center">
      <Checkbox
        id={path ? `backup-checkbox-${path}` : 'backup-checkbox'}
        checked={isChecked || false}
        onCheckedChange={handleCheckedChange}
        disabled={disabled}
        className={cn(
          'transition-opacity duration-150',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
          className
        )}
      />
    </div>
  )
}
