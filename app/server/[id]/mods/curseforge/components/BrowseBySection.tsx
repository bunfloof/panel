import React from 'react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import type { Category } from '@/api/v1/curseforge'

interface BrowseBySectionProps {
  categories?: Category[]
  selectedClass: number | null
  onSelectClass: (classId: number | null) => void
}

export default function BrowseBySection({
  categories,
  selectedClass,
  onSelectClass,
}: BrowseBySectionProps) {
  // Build browse by options from categories with isClass: true
  const browseByOptions = React.useMemo(() => {
    if (!categories) return []

    // Filter for class categories and add "All" option
    const classCategories = categories
      .filter((category) => category.isClass)
      .filter((category) => category.name) // Only include categories with names
      .sort((a, b) => a.displayIndex - b.displayIndex)

    return [
      { id: null, name: 'All', slug: 'all' },
      ...classCategories.map((category) => ({
        id: category.id,
        name: category.name,
        slug: category.slug,
      })),
    ]
  }, [categories])

  // Handle selection change
  const handleSelectionChange = (value: string) => {
    if (value === 'all') {
      onSelectClass(null)
    } else {
      onSelectClass(parseInt(value))
    }
  }

  // Get current value for radio group
  const currentValue = selectedClass?.toString() || 'all'

  return (
    <div>
      <h3 className="font-medium text-sm mb-3">Browse By</h3>
      <RadioGroup value={currentValue} onValueChange={handleSelectionChange}>
        <div className="space-y-2">
          {browseByOptions.map((option) => (
            <div
              key={option.id || 'all'}
              className="flex items-center space-x-2"
            >
              <RadioGroupItem
                value={option.id?.toString() || 'all'}
                id={`browse-${option.id || 'all'}`}
              />
              <Label
                htmlFor={`browse-${option.id || 'all'}`}
                className="text-sm cursor-pointer"
              >
                {option.name}
              </Label>
            </div>
          ))}
        </div>
      </RadioGroup>
    </div>
  )
}
