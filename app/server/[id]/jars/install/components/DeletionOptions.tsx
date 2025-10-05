'use client'

import { Check, Square } from 'lucide-react'

export type DeletionOption =
  | 'everything'
  | 'libraries-mods-only'
  | 'keep-configs'
  | 'keep-world'

interface DeletionOptionsProps {
  selectedOptions: DeletionOption[]
  onOptionsChange: (options: DeletionOption[]) => void
  disabled?: boolean
}

export function DeletionOptions({
  selectedOptions,
  onOptionsChange,
  disabled,
}: DeletionOptionsProps) {
  const options = [
    {
      id: 'everything' as DeletionOption,
      label: 'Delete everything',
      description: 'Remove all files and start completely fresh',
    },
    {
      id: 'libraries-mods-only' as DeletionOption,
      label: 'Delete only libraries, kubejs and mods directories',
      description:
        'Remove modpack-specific folders while preserving other files',
    },
    {
      id: 'keep-configs' as DeletionOption,
      label: 'Keep configs',
      description: 'Preserve custom settings and configurations',
    },
    {
      id: 'keep-world' as DeletionOption,
      label: 'Keep world folders',
      description: 'Preserve world data and player progress',
    },
  ]

  const toggleOption = (optionId: DeletionOption) => {
    if (disabled) return

    if (optionId === 'everything') {
      if (selectedOptions.includes('everything')) {
        // Deselecting "everything" - remove it and clear all other options
        onOptionsChange([])
      } else {
        // Selecting "everything" - deselect all others and select only this
        onOptionsChange(['everything'])
      }
    } else if (optionId === 'libraries-mods-only') {
      if (selectedOptions.includes('libraries-mods-only')) {
        // Deselecting "libraries-mods-only"
        onOptionsChange(
          selectedOptions.filter((opt) => opt !== 'libraries-mods-only')
        )
      } else {
        // Selecting "libraries-mods-only" - remove "everything" first, then add this
        const newOptions = selectedOptions.filter((opt) => opt !== 'everything')
        onOptionsChange([...newOptions, 'libraries-mods-only'])
      }
    } else {
      // For keep-configs and keep-world options
      // Remove "everything" and "libraries-mods-only" first if they exist
      const newOptions = selectedOptions.filter(
        (opt) => opt !== 'everything' && opt !== 'libraries-mods-only'
      )

      if (selectedOptions.includes(optionId)) {
        // Remove the option
        onOptionsChange(newOptions.filter((opt) => opt !== optionId))
      } else {
        // Add the option
        onOptionsChange([...newOptions, optionId])
      }
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-medium">File Deletion Options</h3>
      <div className="space-y-2">
        {options.map((option) => {
          const isSelected = selectedOptions.includes(option.id)

          return (
            <div
              key={option.id}
              className={`flex items-start space-x-3 p-3 rounded-lg border cursor-pointer transition-all ${
                isSelected
                  ? 'border-blue-500 bg-blue-500/10 dark:bg-blue-500/20'
                  : 'border-border hover:border-muted-foreground bg-background'
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={() => toggleOption(option.id)}
            >
              <div className="mt-0.5">
                {isSelected ? (
                  <div className="bg-blue-500 rounded p-0.5">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                ) : (
                  <Square className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1">
                <div className="font-medium">{option.label}</div>
                <div className="text-sm text-muted-foreground">
                  {option.description}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
