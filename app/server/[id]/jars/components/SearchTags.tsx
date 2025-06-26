import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface SearchTagsProps {
  selectedCategory: string | null
  selectedCompatibility: string[]
  searchQuery: string
  onClearCategory: () => void
  onClearCompatibility: (compatibility: string) => void
  onClearSearch: () => void
  onClearAll: () => void
}

export default function SearchTags({
  selectedCategory,
  selectedCompatibility,
  searchQuery,
  onClearCategory,
  onClearCompatibility,
  onClearSearch,
}: SearchTagsProps) {
  const hasAnyFilters =
    selectedCategory !== null ||
    selectedCompatibility.length > 0 ||
    searchQuery.trim() !== ''

  if (!hasAnyFilters) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mb-2">
      {/* Search query tag */}
      {searchQuery.trim() && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <span className="text-xs">Search:</span>
          <span className="font-medium">{searchQuery}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={onClearSearch}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      )}

      {/* Category tag */}
      {selectedCategory && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <span className="text-xs">Category:</span>
          <span className="font-medium">{selectedCategory}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={onClearCategory}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      )}

      {/* Compatibility tags */}
      {selectedCompatibility.map((compatibility) => (
        <Badge
          key={compatibility}
          variant="secondary"
          className="flex items-center gap-1"
        >
          <span className="text-xs">Compatibility:</span>
          <span className="font-medium capitalize">{compatibility}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={() => onClearCompatibility(compatibility)}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      ))}
    </div>
  )
}
