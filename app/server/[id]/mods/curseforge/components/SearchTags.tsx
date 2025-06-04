import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'
import { ModLoaderType } from '@/api/v1/curseforge'
import type { Category } from '@/api/v1/curseforge'

interface SearchTagsProps {
  selectedClass: number | null
  selectedModLoaders: ModLoaderType[]
  selectedGameVersion: string
  selectedCategories: number[]
  searchQuery: string
  categories?: Category[]
  onClearClass: () => void
  onClearModLoader: (loader: ModLoaderType) => void
  onClearGameVersion: () => void
  onClearCategory: (categoryId: number) => void
  onClearSearch: () => void
  onClearAll: () => void
  getBrowseByName: (classId: number | null) => string
}

// Mod loader type names
const MOD_LOADER_NAMES: Record<ModLoaderType, string> = {
  [ModLoaderType.Any]: 'Any',
  [ModLoaderType.Forge]: 'Forge',
  [ModLoaderType.Cauldron]: 'Cauldron',
  [ModLoaderType.LiteLoader]: 'LiteLoader',
  [ModLoaderType.Fabric]: 'Fabric',
  [ModLoaderType.Quilt]: 'Quilt',
  [ModLoaderType.NeoForge]: 'NeoForge',
}

export default function SearchTags({
  selectedClass,
  selectedModLoaders,
  selectedGameVersion,
  selectedCategories,
  searchQuery,
  categories,
  onClearClass,
  onClearModLoader,
  onClearGameVersion,
  onClearCategory,
  onClearSearch,
  onClearAll,
  getBrowseByName,
}: SearchTagsProps) {
  const hasAnyFilters =
    selectedClass !== null ||
    selectedModLoaders.length > 0 ||
    selectedGameVersion !== '' ||
    selectedCategories.length > 0 ||
    searchQuery.trim() !== ''

  if (!hasAnyFilters) {
    return null
  }

  // Get category name by ID
  const getCategoryName = (categoryId: number): string => {
    if (!categories) return `Category ${categoryId}`
    const category = categories.find((cat) => cat.id === categoryId)
    return category?.name || `Category ${categoryId}`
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

      {/* Browse by class tag */}
      {selectedClass !== null && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <span className="text-xs">Browse:</span>
          <span className="font-medium">{getBrowseByName(selectedClass)}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={onClearClass}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      )}

      {/* Mod loader tags */}
      {selectedModLoaders.map((loader) => (
        <Badge
          key={loader}
          variant="secondary"
          className="flex items-center gap-1"
        >
          <span className="text-xs">Loader:</span>
          <span className="font-medium">{MOD_LOADER_NAMES[loader]}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={() => onClearModLoader(loader)}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      ))}

      {/* Game version tag - now single version */}
      {selectedGameVersion && (
        <Badge variant="secondary" className="flex items-center gap-1">
          <span className="text-xs">Version:</span>
          <span className="font-medium">{selectedGameVersion}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={onClearGameVersion}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      )}

      {/* Category tags */}
      {selectedCategories.map((categoryId) => (
        <Badge
          key={categoryId}
          variant="secondary"
          className="flex items-center gap-1"
        >
          <span className="text-xs">Category:</span>
          <span className="font-medium">{getCategoryName(categoryId)}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-4 w-4 p-0 ml-1"
            onClick={() => onClearCategory(categoryId)}
          >
            <X className="h-3 w-3" />
          </Button>
        </Badge>
      ))}

      {/* Clear all button */}
    </div>
  )
}
