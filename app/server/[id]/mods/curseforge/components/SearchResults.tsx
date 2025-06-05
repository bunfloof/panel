/* eslint-disable @next/next/no-img-element */
import React from 'react'
import Link from 'next/link'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Download,
  Calendar,
  HardDrive,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
} from 'lucide-react'
import { ModsSearchSortField } from '@/api/v1/curseforge'
import type { SearchModsResponse, SortOrder, Mod } from '@/api/v1/curseforge'
import { Spinner } from '@/components/ui/spinner'
import { useParams } from 'next/navigation'

interface SearchResultsProps {
  results?: SearchModsResponse
  loading: boolean
  error: unknown
  sortField: ModsSearchSortField
  sortOrder: SortOrder
  currentPage: number
  onSortChange: (field: ModsSearchSortField, order: SortOrder) => void
  onPageChange: (page: number) => void
}

// Sort options for the dropdown
const SORT_OPTIONS = [
  {
    value: ModsSearchSortField.Featured,
    label: 'Featured',
    order: 'desc' as SortOrder,
  },
  {
    value: ModsSearchSortField.Popularity,
    label: 'Popularity',
    order: 'desc' as SortOrder,
  },
  {
    value: ModsSearchSortField.TotalDownloads,
    label: 'Total Downloads',
    order: 'desc' as SortOrder,
  },
  {
    value: ModsSearchSortField.LastUpdated,
    label: 'Last Updated',
    order: 'desc' as SortOrder,
  },
  {
    value: ModsSearchSortField.Name,
    label: 'Name A-Z',
    order: 'asc' as SortOrder,
  },
  {
    value: ModsSearchSortField.Name,
    label: 'Name Z-A',
    order: 'desc' as SortOrder,
  },
  {
    value: ModsSearchSortField.Author,
    label: 'Author A-Z',
    order: 'asc' as SortOrder,
  },
  {
    value: ModsSearchSortField.Rating,
    label: 'Rating',
    order: 'desc' as SortOrder,
  },
]

// Format numbers for display - show full numbers like CurseForge
const formatNumber = (num: number): string => {
  return num.toLocaleString()
}

// Format file size
const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  } else if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`
  }
  return `${bytes} B`
}

// Format date
const formatDate = (dateString: string): string => {
  const date = new Date(dateString)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Get mod loader name
const getModLoaderName = (modLoader: number): string => {
  const loaderMap: Record<number, string> = {
    0: 'Any',
    1: 'Forge',
    2: 'Cauldron',
    3: 'LiteLoader',
    4: 'Fabric',
    5: 'Quilt',
    6: 'NeoForge',
  }
  return loaderMap[modLoader] || 'Unknown'
}

// Extract category from CurseForge URL and map to display name
const getCategoryDisplayName = (websiteUrl: string): string => {
  const classMap: Record<string, string> = {
    shaders: 'Shaders',
    'mc-mods': 'Mods',
    modpacks: 'Modpacks',
    customization: 'Customization',
    'mc-addons': 'Addons',
    'data-packs': 'Data Packs',
    'bukkit-plugins': 'Bukkit Plugins',
    worlds: 'Worlds',
    'texture-packs': 'Resource Packs',
  }

  try {
    const url = new URL(websiteUrl)
    const pathParts = url.pathname.split('/')
    // URL format: /minecraft/{category}/{slug}
    if (pathParts.length >= 3 && pathParts[1] === 'minecraft') {
      const category = pathParts[2]
      return classMap[category] || 'Mods' // fallback to 'Mods' if category not found
    }
  } catch {
    // If URL parsing fails, fallback to 'Mods'
  }

  return 'Mods'
}

// Pagination component that can be reused
function PaginationComponent({
  currentPage,
  totalPages,
  startIndex,
  endIndex,
  totalCount,
  onPageChange,
}: {
  currentPage: number
  totalPages: number
  startIndex: number
  endIndex: number
  totalCount: number
  onPageChange: (page: number) => void
}) {
  if (totalPages <= 1) return null

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div className="text-sm text-muted-foreground order-2 md:order-1">
        {startIndex}-{endIndex} of {formatNumber(totalCount)} projects
      </div>

      <div className="flex items-center justify-center gap-2 order-1 md:order-2">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage === 0}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        {/* Page numbers */}
        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
          const pageIndex =
            Math.max(0, Math.min(currentPage - 2, totalPages - 5)) + i
          return (
            <Button
              key={pageIndex}
              variant={pageIndex === currentPage ? 'default' : 'outline'}
              size="sm"
              onClick={() => onPageChange(pageIndex)}
            >
              {pageIndex + 1}
            </Button>
          )
        })}

        <Button
          variant="outline"
          size="sm"
          disabled={currentPage === totalPages - 1}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

// Mod card component - more compact like CurseForge
function ModCard({ mod }: { mod: Mod }) {
  const params = useParams()
  const serverId = params?.id as string
  const latestFile = mod.latestFiles[0]

  // Deduplicate categories first to avoid duplicate keys
  const uniqueCategories = mod.categories.filter(
    (category, index, array) =>
      array.findIndex((c) => c.id === category.id) === index
  )

  const primaryCategory = uniqueCategories.find(
    (cat) => cat.id === mod.primaryCategoryId
  )
  const otherCategories = uniqueCategories
    .filter((cat) => cat.id !== mod.primaryCategoryId)
    .slice(0, 2)

  // Get mod loader name and check if it's meaningful
  const modLoaderName = latestFile?.sortableGameVersions?.[0]
    ? getModLoaderName(latestFile.sortableGameVersions[0].gameVersionTypeId)
    : null
  const showModLoader = modLoaderName && modLoaderName !== 'Unknown'

  // Get the category display name from the website URL
  const categoryDisplayName = getCategoryDisplayName(mod.links.websiteUrl)

  return (
    <div className="bg-card border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex gap-4">
        {/* Mod logo - smaller and more compact */}
        <div className="flex-shrink-0">
          <img
            src={
              mod.logo?.thumbnailUrl ||
              mod.logo?.url ||
              '/images/mod-placeholder.png'
            }
            alt={`${mod.name} logo`}
            className="w-16 h-16 rounded object-cover bg-muted"
            loading="lazy"
            onError={(e) => {
              // Fallback to a simple colored background if image fails to load
              const target = e.target as HTMLImageElement
              target.style.display = 'none'
              target.parentElement!.innerHTML = `
                <div class="w-16 h-16 rounded bg-muted flex items-center justify-center">
                  <span class="text-2xl font-bold text-muted-foreground">
                    ${mod.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              `
            }}
          />
        </div>

        {/* Mod info */}
        <div className="flex-1 min-w-0">
          {/* Title and author */}
          <div className="mb-2">
            <h3 className="font-semibold text-lg leading-tight mb-1">
              <Link
                href={`/server/${serverId}/mods/curseforge/${mod.id}`}
                className="hover:underline line-clamp-1"
              >
                {mod.name}
              </Link>
            </h3>
            <div className="text-sm text-muted-foreground">
              By{' '}
              {mod.authors
                .map((author) => (
                  <span
                    key={author.id}
                    className="text-foreground hover:underline cursor-pointer"
                    onClick={() => {
                      window.open(author.url, '_blank', 'noopener,noreferrer')
                    }}
                  >
                    {author.name}
                  </span>
                ))
                .reduce(
                  (prev: React.ReactNode[], curr: React.ReactNode) =>
                    prev.length === 0 ? [curr] : [...prev, ', ', curr],
                  []
                )}
            </div>
          </div>

          {/* Description */}
          <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
            {mod.summary}
          </p>

          {/* Stats - mobile responsive with wrapping */}
          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mb-2">
            <div className="flex items-center gap-1">
              <Download className="w-3 h-3" />
              {formatNumber(mod.downloadCount)}
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {formatDate(mod.dateModified)}
            </div>
            {latestFile && (
              <>
                <div className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3" />
                  {formatFileSize(latestFile.fileLength)}
                </div>
                <div className="flex items-center gap-1">
                  <Gamepad2 className="w-3 h-3" />
                  {latestFile.gameVersions[0]}
                </div>
                {showModLoader && <div>{modLoaderName}</div>}
              </>
            )}
          </div>

          {/* Categories */}
          <div className="flex flex-wrap gap-1">
            <Badge variant="secondary" className="text-xs">
              {categoryDisplayName}
            </Badge>
            {primaryCategory && (
              <Badge
                key={`primary-${primaryCategory.id}`}
                variant="outline"
                className="text-xs"
              >
                {primaryCategory.name}
              </Badge>
            )}
            {otherCategories.map((category) => (
              <Badge
                key={`other-${category.id}`}
                variant="outline"
                className="text-xs"
              >
                {category.name}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SearchResults({
  results,
  loading,
  error,
  sortField,
  sortOrder,
  currentPage,
  onSortChange,
  onPageChange,
}: SearchResultsProps) {
  // Build sort value for select
  const sortValue = `${sortField}-${sortOrder}`

  // Handle sort change
  const handleSortChange = (value: string) => {
    const option = SORT_OPTIONS.find(
      (opt) => `${opt.value}-${opt.order}` === value
    )
    if (option) {
      onSortChange(option.value, option.order)
    }
  }

  // Calculate pagination
  const totalPages = results
    ? Math.ceil(results.pagination.totalCount / results.pagination.pageSize)
    : 0
  const startIndex = currentPage * (results?.pagination.pageSize || 20) + 1
  const endIndex = Math.min(
    startIndex + (results?.pagination.pageSize || 20) - 1,
    results?.pagination.totalCount || 0
  )

  return (
    <div className="space-y-4">
      {/* Header with sort and count - separate from pagination */}
      <div className="space-y-4">
        {/* Sort and result count */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Select value={sortValue} onValueChange={handleSortChange}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem
                    key={`${option.value}-${option.order}`}
                    value={`${option.value}-${option.order}`}
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="text-sm text-muted-foreground">
              {loading
                ? 'Loading...'
                : error
                ? 'Error loading results'
                : results
                ? `${formatNumber(
                    results.pagination.totalCount
                  )} projects found`
                : 'No results'}
            </div>
          </div>
        </div>

        {/* Top pagination - separate line on mobile */}
        {results && totalPages > 1 && (
          <div className="border-t pt-4">
            <PaginationComponent
              currentPage={currentPage}
              totalPages={totalPages}
              startIndex={startIndex}
              endIndex={endIndex}
              totalCount={results.pagination.totalCount}
              onPageChange={onPageChange}
            />
          </div>
        )}
      </div>

      {/* Results */}
      {loading ? (
        <div className="text-center py-12">
          <Spinner className="w-8 h-8 animate-spin mx-auto" />
          <p className="text-muted-foreground mt-2">Loading mods...</p>
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-destructive">
            Error loading results:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </p>
        </div>
      ) : !results || results.data.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            No mods found matching your criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {results.data.map((mod) => (
            <ModCard key={mod.id} mod={mod} />
          ))}
        </div>
      )}

      {/* Bottom pagination */}
      {results && totalPages > 1 && (
        <div className="border-t pt-4">
          <PaginationComponent
            currentPage={currentPage}
            totalPages={totalPages}
            startIndex={startIndex}
            endIndex={endIndex}
            totalCount={results.pagination.totalCount}
            onPageChange={onPageChange}
          />
        </div>
      )}
    </div>
  )
}
