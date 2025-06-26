import React from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

interface FiltersSectionProps {
  allCompatibility: string[]
  selectedCompatibility: string[]
  onCompatibilityChange: (compatibility: string[]) => void
}

export default function FiltersSection({
  allCompatibility,
  selectedCompatibility,
  onCompatibilityChange,
}: FiltersSectionProps) {
  // Handle compatibility checkbox changes
  const handleCompatibilityChange = (
    compatibility: string,
    checked: boolean
  ) => {
    if (checked) {
      onCompatibilityChange([...selectedCompatibility, compatibility])
    } else {
      onCompatibilityChange(
        selectedCompatibility.filter((c) => c !== compatibility)
      )
    }
  }

  return (
    <div className="space-y-6">
      {/* Compatibility Filter */}
      {allCompatibility.length > 0 && (
        <div>
          <h3 className="font-medium text-sm mb-3">Compatibility</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {allCompatibility.map((compatibility) => (
              <div key={compatibility} className="flex items-center space-x-2">
                <Checkbox
                  id={`compat-${compatibility}`}
                  checked={selectedCompatibility.includes(compatibility)}
                  onCheckedChange={(checked) =>
                    handleCompatibilityChange(compatibility, checked as boolean)
                  }
                />
                <Label
                  htmlFor={`compat-${compatibility}`}
                  className="text-sm cursor-pointer capitalize"
                >
                  {compatibility}
                </Label>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
