'use client'

import { useFilesStore } from '@/stores/filesStore'
import { cn } from '@/lib/utils'

interface FileActionCheckboxProps {
  name?: string
  checked?: boolean
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void
  className?: string
  disabled?: boolean
}

export default function FileActionCheckbox({
  name,
  checked,
  onChange,
  className,
  disabled = false,
}: FileActionCheckboxProps) {
  const { selectedFiles, appendSelectedFile, removeSelectedFile } =
    useFilesStore()

  // If name is provided, use the store to check if it's selected
  // Otherwise, use the checked prop directly (for "select all" checkbox)
  const isChecked = name ? selectedFiles.includes(name) : checked

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return

    const checked = event.target.checked

    if (onChange) {
      onChange(event)
      return
    }

    if (!name) return

    if (checked) {
      appendSelectedFile(name)
    } else {
      removeSelectedFile(name)
    }
  }

  return (
    <input
      type="checkbox"
      checked={isChecked || false}
      onChange={handleChange}
      disabled={disabled}
      className={cn(
        'h-4 w-4 rounded border-gray-300 focus:ring-blue-500 transition-opacity duration-150',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    />
  )
}
