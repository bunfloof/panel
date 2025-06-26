'use client'

import { useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import { getBuilds } from '@/api/v1/mcjars'
import type { ServerTypeKey, VersionBuild } from '@/api/v1/mcjars'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { Search, Calendar, HardDrive, Archive } from 'lucide-react'
import Link from 'next/link'
import { FaJava } from 'react-icons/fa6'

type SortField = 'version' | 'type' | 'date' | 'builds' | 'java'
type SortOrder = 'asc' | 'desc'

interface BuildsListItem {
  version: string
  versionBuild: VersionBuild
}

// Sort options for the dropdown
const SORT_OPTIONS = [
  {
    value: 'version',
    label: 'Newest Version',
    order: 'desc' as SortOrder,
  },
  {
    value: 'version',
    label: 'Oldest Version',
    order: 'asc' as SortOrder,
  },
  {
    value: 'date',
    label: 'Latest Updated',
    order: 'desc' as SortOrder,
  },
  {
    value: 'date',
    label: 'Earliest Updated',
    order: 'asc' as SortOrder,
  },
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
    value: 'type',
    label: 'Release First',
    order: 'asc' as SortOrder,
  },
  {
    value: 'java',
    label: 'Java Version',
    order: 'desc' as SortOrder,
  },
]

// Format numbers for display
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

// Get version type badge variant
const getVersionTypeBadge = (type: string) => {
  switch (type.toLowerCase()) {
    case 'release':
      return { variant: 'default' as const, color: 'text-green-600' }
    case 'snapshot':
      return { variant: 'secondary' as const, color: 'text-yellow-600' }
    case 'beta':
      return { variant: 'outline' as const, color: 'text-blue-600' }
    case 'alpha':
      return { variant: 'destructive' as const, color: 'text-red-600' }
    default:
      return { variant: 'outline' as const, color: 'text-muted-foreground' }
  }
}

// Version build card component
function VersionBuildCard({
  version,
  versionBuild,
  type,
}: {
  version: string
  versionBuild: VersionBuild
  type: ServerTypeKey
}) {
  const params = useParams()
  const serverId = params?.id as string
  const { variant } = getVersionTypeBadge(versionBuild.type)
  const latestBuild = versionBuild.latest

  return (
    <div className="bg-card border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-semibold text-lg">Minecraft {version}</h3>
            <Badge variant={variant} className="text-xs">
              {versionBuild.type}
            </Badge>
            {!versionBuild.supported && (
              <Badge variant="outline" className="text-xs">
                Unsupported
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Archive className="w-4 h-4" />
              {formatNumber(versionBuild.builds)} builds
            </div>
            <div className="flex items-center gap-1">
              <FaJava className="w-4 h-4" />
              Java {versionBuild.java}
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {formatDate(versionBuild.created)}
            </div>
          </div>
        </div>
      </div>

      {/* Latest build info */}
      <div className="bg-muted/30 rounded-lg p-3 mb-3">
        <h4 className="font-medium text-sm mb-2">
          Latest Build: {latestBuild.name}
        </h4>
        <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2">
          <div className="flex items-center gap-1">
            <HardDrive className="w-3 h-3" />
            {formatFileSize(latestBuild.jarSize)}
          </div>
          <div className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {formatDate(latestBuild.created)}
          </div>
        </div>

        {/* Changes */}
        {latestBuild.changes.length > 0 && (
          <div>
            <span className="text-xs font-medium">Changes:</span>
            <ul className="text-xs text-muted-foreground mt-1">
              {latestBuild.changes.slice(0, 3).map((change, index) => (
                <li key={index}>• {change}</li>
              ))}
              {latestBuild.changes.length > 3 && (
                <li>• ... and {latestBuild.changes.length - 3} more</li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 justify-end">
        <Button size="sm" variant="outline" asChild>
          <Link href={`/server/${serverId}/jars/${type}/${version}`}>
            View All Builds
          </Link>
        </Button>
      </div>
    </div>
  )
}

export default function JarBuildsPage() {
  const params = useParams()
  const type = params?.type as ServerTypeKey

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVersionType, setSelectedVersionType] = useState<string>('')
  const [sortField, setSortField] = useState<SortField>('version')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')

  // Fetch builds data
  const {
    data: buildsData,
    error: buildsError,
    isLoading: buildsLoading,
  } = useSWR(type ? ['mcjars-builds', type] : null, () => getBuilds(type), {
    revalidateOnFocus: false,
  })

  // Process and filter builds
  const { filteredResults, allVersionTypes } = useMemo(() => {
    if (!buildsData?.builds) {
      return { filteredResults: [], allVersionTypes: [] }
    }

    // Convert builds object to array
    const buildsArray: BuildsListItem[] = Object.entries(buildsData.builds).map(
      ([version, versionBuild]) => ({
        version,
        versionBuild,
      })
    )

    // Extract all version types
    const versionTypes = Array.from(
      new Set(buildsArray.map((item) => item.versionBuild.type))
    ).sort()

    // Apply filters
    let filtered = buildsArray

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (item) =>
          item.version.toLowerCase().includes(query) ||
          item.versionBuild.type.toLowerCase().includes(query) ||
          item.versionBuild.latest.name.toLowerCase().includes(query)
      )
    }

    // Filter by version type
    if (selectedVersionType) {
      filtered = filtered.filter(
        (item) => item.versionBuild.type === selectedVersionType
      )
    }

    // Sort results
    filtered.sort((a, b) => {
      let comparison = 0
      switch (sortField) {
        case 'version':
          // Sort by semantic version
          const aVersion = a.version.split('.').map(Number)
          const bVersion = b.version.split('.').map(Number)
          for (let i = 0; i < Math.max(aVersion.length, bVersion.length); i++) {
            const av = aVersion[i] || 0
            const bv = bVersion[i] || 0
            if (av !== bv) {
              comparison = av - bv
              break
            }
          }
          break
        case 'type':
          comparison = a.versionBuild.type.localeCompare(b.versionBuild.type)
          break
        case 'date':
          comparison =
            new Date(a.versionBuild.created).getTime() -
            new Date(b.versionBuild.created).getTime()
          break
        case 'builds':
          comparison = a.versionBuild.builds - b.versionBuild.builds
          break
        case 'java':
          comparison = a.versionBuild.java - b.versionBuild.java
          break
        default:
          comparison = 0
      }
      return sortOrder === 'desc' ? -comparison : comparison
    })

    return {
      filteredResults: filtered,
      allVersionTypes: ['All', ...versionTypes],
    }
  }, [buildsData, searchQuery, selectedVersionType, sortField, sortOrder])

  // Handle search
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    // Search is handled automatically by the useMemo above
  }

  // Handle sort change
  const handleSortChange = (value: string) => {
    const option = SORT_OPTIONS.find(
      (opt) => `${opt.value}-${opt.order}` === value
    )
    if (option) {
      setSortField(option.value as SortField)
      setSortOrder(option.order)
    }
  }

  // Build sort value for select
  const sortValue = `${sortField}-${sortOrder}`

  return (
    <div className="space-y-6">
      {/* Search and filters */}
      <div className="space-y-4">
        {/* Search bar */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            type="text"
            placeholder="Search versions or builds..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1"
          />
          <Button type="submit">
            <Search className="h-4 w-4" />
          </Button>
        </form>

        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Type:</label>
            <Select
              value={selectedVersionType}
              onValueChange={(value) =>
                setSelectedVersionType(value === 'All' ? '' : value)
              }
            >
              <SelectTrigger className="w-32">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                {allVersionTypes.map((type) => (
                  <SelectItem key={type} value={type === 'All' ? 'All' : type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium">Sort:</label>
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
          </div>

          <div className="text-sm text-muted-foreground flex items-center">
            {buildsLoading
              ? 'Loading...'
              : buildsError
              ? 'Error loading builds'
              : `${formatNumber(filteredResults.length)} versions found`}
          </div>
        </div>
      </div>

      {/* Results */}
      {buildsLoading ? (
        <div className="text-center py-12">
          <Spinner className="w-8 h-8 animate-spin mx-auto" />
          <p className="text-muted-foreground mt-2">Loading builds...</p>
        </div>
      ) : buildsError ? (
        <div className="text-center py-12">
          <p className="text-destructive">
            Error loading builds:{' '}
            {buildsError instanceof Error
              ? buildsError.message
              : 'Unknown error'}
          </p>
        </div>
      ) : filteredResults.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            No builds found matching your criteria.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredResults.map((item) => (
            <VersionBuildCard
              key={item.version}
              version={item.version}
              versionBuild={item.versionBuild}
              type={type}
            />
          ))}
        </div>
      )}
    </div>
  )
}
