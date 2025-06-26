import React from 'react'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'

interface BrowseBySectionProps {
  categories: string[]
  selectedCategory: string | null
  onSelectCategory: (category: string | null) => void
}

export default function BrowseBySection({
  categories,
  selectedCategory,
  onSelectCategory,
}: BrowseBySectionProps) {
  // Handle selection change
  const handleSelectionChange = (value: string) => {
    if (value === 'All') {
      onSelectCategory(null)
    } else {
      onSelectCategory(value)
    }
  }

  // Get current value for radio group
  const currentValue = selectedCategory || 'All'

  return (
    <div>
      <h3 className="font-medium text-sm mb-3">Browse By</h3>
      <RadioGroup value={currentValue} onValueChange={handleSelectionChange}>
        <div className="space-y-2">
          {categories.map((category) => (
            <div key={category} className="flex items-center space-x-2">
              <RadioGroupItem value={category} id={`browse-${category}`} />
              <Label
                htmlFor={`browse-${category}`}
                className="text-sm cursor-pointer"
              >
                {category}
              </Label>
            </div>
          ))}
        </div>
      </RadioGroup>
    </div>
  )
}
