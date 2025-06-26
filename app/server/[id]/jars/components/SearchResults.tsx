/* eslint-disable @next/next/no-img-element */
import React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Globe, AlertTriangle, FlaskConical, Archive } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import type { SortField, SortOrder } from '../page'
import type { ServerType } from '@/api/v1/mcjars'

interface SearchResultsProps {
  results: Array<{
    key: string
    type: ServerType
    category: string
  }>
  loading: boolean
  error: unknown
  sortField: SortField
  sortOrder: SortOrder
  onSortChange: (field: SortField, order: SortOrder) => void
}

// Sort options for the dropdown
const SORT_OPTIONS = [
  {
    value: 'builds',
    label: 'Most Builds',
    order: 'desc' as SortOrder,
  },
  {
    value: 'builds',
    label: 'Least Builds',
    order: 'asc' as SortOrder,
  },
  {
    value: 'name',
    label: 'Name A-Z',
    order: 'asc' as SortOrder,
  },
  {
    value: 'name',
    label: 'Name Z-A',
    order: 'desc' as SortOrder,
  },
  {
    value: 'experimental',
    label: 'Stable First',
    order: 'asc' as SortOrder,
  },
  {
    value: 'experimental',
    label: 'Experimental First',
    order: 'desc' as SortOrder,
  },
]

// Format numbers for display
const formatNumber = (num: number): string => {
  return num.toLocaleString()
}

// Server jar card component
function ServerJarCard({
  serverKey,
  serverType,
}: {
  serverKey: string
  serverType: ServerType
  category: string
}) {
  const params = useParams()
  const serverId = params?.id as string
  return (
    <div className="bg-card border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex gap-4">
        {/* Server logo */}
        <div className="flex-shrink-0">
          <img
            src={serverType.icon}
            alt={`${serverType.name} logo`}
            className="w-16 h-16 rounded object-cover bg-muted"
            loading="lazy"
            onError={(e) => {
              // Fallback to a simple colored background if image fails to load
              const target = e.target as HTMLImageElement
              target.style.display = 'none'
              target.parentElement!.innerHTML = `
                <div class="w-16 h-16 rounded flex items-center justify-center" style="background-color: ${
                  serverType.color
                }">
                  <span class="text-2xl font-bold text-white">
                    ${serverType.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              `
            }}
          />
        </div>

        {/* Server info */}
        <div className="flex-1 min-w-0">
          {/* Title and badges - clickable row */}
          <Link
            href={`/server/${serverId}/jars/${serverKey}`}
            className="block group"
          >
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-lg leading-tight group-hover:underline">
                  {serverType.name}
                </h3>
                {serverType.experimental && (
                  <Badge variant="destructive" className="text-xs">
                    <FlaskConical className="w-3 h-3 mr-1" />
                    Experimental
                  </Badge>
                )}
                {serverType.deprecated && (
                  <Badge variant="outline" className="text-xs">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Deprecated
                  </Badge>
                )}
              </div>
            </div>
          </Link>

          {/* Description */}
          <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
            {serverType.description}
          </p>

          {/* Stats */}
          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground mb-2">
            <div className="flex items-center gap-1">
              <Archive className="w-3 h-3" />
              {formatNumber(serverType.builds)} builds
            </div>
            <div className="flex items-center gap-1">
              <Globe className="w-3 h-3" />
              {formatNumber(serverType.versions.minecraft)} MC versions
            </div>
            {serverType.versions.project > 0 && (
              <div className="flex items-center gap-1">
                <Globe className="w-3 h-3" />
                {formatNumber(serverType.versions.project)} project versions
              </div>
            )}
          </div>

          {/* Categories and compatibility */}
          <div className="flex flex-wrap gap-1">
            {serverType.categories.map((cat) => (
              <Badge key={cat} variant="secondary" className="text-xs">
                {cat}
              </Badge>
            ))}
            {serverType.compatibility.map((compat) => (
              <Badge
                key={compat}
                variant="outline"
                className="text-xs capitalize"
              >
                {compat}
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
  onSortChange,
}: SearchResultsProps) {
  // Build sort value for select
  const sortValue = `${sortField}-${sortOrder}`

  // Handle sort change
  const handleSortChange = (value: string) => {
    const option = SORT_OPTIONS.find(
      (opt) => `${opt.value}-${opt.order}` === value
    )
    if (option) {
      onSortChange(option.value as SortField, option.order)
    }
  }

  return (
    <div className="space-y-4">
      {/* Header with sort and count */}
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
              : `${formatNumber(results.length)} server types found`}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="text-center py-12">
          <Spinner className="w-8 h-8 animate-spin mx-auto" />
          <p className="text-muted-foreground mt-2">Loading server jars...</p>
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-destructive">
            Error loading results:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            No server jars found matching your criteria.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((item) => (
            <ServerJarCard
              key={item.key}
              serverKey={item.key}
              serverType={item.type}
              category={item.category}
            />
          ))}
        </div>
      )}
    </div>
  )
}
