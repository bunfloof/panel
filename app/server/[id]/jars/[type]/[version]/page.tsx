'use client'

import { useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import Link from 'next/link'
import { getVersionBuilds } from '@/api/v1/mcjars'
import type { ServerTypeKey, VersionBuildInfo } from '@/api/v1/mcjars'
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
import {
  Search,
  Calendar,
  HardDrive,
  ArrowLeft,
  HardDriveDownload,
} from 'lucide-react'
import JarDownloadButton from '../../components/JarDownloadButton'

type SortField = 'name' | 'buildNumber' | 'date' | 'size'
type SortOrder = 'asc' | 'desc'

// Sort options for the dropdown
const SORT_OPTIONS = [
  {
    value: 'buildNumber',
    label: 'Newest Build',
    order: 'desc' as SortOrder,
  },
  {
    value: 'buildNumber',
    label: 'Oldest Build',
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
    value: 'date',
    label: 'Latest Updated',
    order: 'desc' as SortOrder,
  },
  {
    value: 'size',
    label: 'Largest File',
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
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Individual build card component
function BuildCard({
  build,
  serverId,
  type,
  version,
}: {
  build: VersionBuildInfo
  serverId: string
  type: string
  version: string
}) {
  const downloadUrl = build.jarUrl || build.zipUrl
  const fileSize = build.jarSize || build.zipSize

  return (
    <div className="bg-card border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="mb-3">
        <div className="flex items-center gap-2 mb-2">
          <h3 className="font-semibold text-lg">
            {build.name}
            {build.projectVersionId &&
              build.projectVersionId !== build.name && (
                <span className="text-muted-foreground ml-1">
                  ({build.projectVersionId})
                </span>
              )}
          </h3>
          {build.experimental && (
            <Badge variant="destructive" className="text-xs">
              Experimental
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
          <span>Build #{build.buildNumber}</span>
          {fileSize && (
            <div className="flex items-center gap-1">
              <HardDrive className="w-4 h-4" />
              {formatFileSize(fileSize)}
            </div>
          )}
          {build.created && (
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {formatDate(build.created)}
            </div>
          )}
        </div>

        {/* Changes */}
        {build.changes.length > 0 && (
          <div className="mb-3">
            <h4 className="text-sm font-medium mb-2">Changes:</h4>
            <ul className="text-sm text-muted-foreground space-y-1">
              {build.changes.map((change, index) => (
                <li key={index} className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>{change}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Download and Install buttons on separate row */}
      <div className="flex justify-end gap-3">
        {downloadUrl ? (
          <JarDownloadButton
            downloadUrl={downloadUrl}
            fileName={
              build.name.includes('.jar') || build.name.includes('.zip')
                ? build.name
                : `${build.name}.${build.jarUrl ? 'jar' : 'zip'}`
            }
            fileSize={fileSize}
          />
        ) : (
          <Button disabled>No Download Available</Button>
        )}
        <Link
          href={`/server/${serverId}/jars/install?type=${type}&version=${version}&build_id=${build.id}`}
        >
          <Button className="flex items-center gap-2">
            <HardDriveDownload className="w-4 h-4" />
            Install
          </Button>
        </Link>
      </div>
    </div>
  )
}

export default function VersionBuildsPage() {
  const params = useParams()
  const serverId = params?.id as string
  const type = params?.type as ServerTypeKey
  const version = params?.version as string

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [sortField, setSortField] = useState<SortField>('buildNumber')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')

  // Fetch version builds data
  const {
    data: versionBuildsData,
    error: versionBuildsError,
    isLoading: versionBuildsLoading,
  } = useSWR(
    type && version ? ['mcjars-version-builds', type, version] : null,
    () => getVersionBuilds(type, version),
    { revalidateOnFocus: false }
  )

  // Process and filter builds
  const filteredResults = useMemo(() => {
    if (!versionBuildsData?.builds) {
      return []
    }

    let filtered = [...versionBuildsData.builds]

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (build) =>
          build.name.toLowerCase().includes(query) ||
          build.projectVersionId?.toLowerCase().includes(query) ||
          build.changes.some((change) => change.toLowerCase().includes(query))
      )
    }

    // Sort results
    filtered.sort((a, b) => {
      let comparison = 0
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name)
          break
        case 'buildNumber':
          comparison = a.buildNumber - b.buildNumber
          break
        case 'date':
          const aDate = a.created ? new Date(a.created).getTime() : 0
          const bDate = b.created ? new Date(b.created).getTime() : 0
          comparison = aDate - bDate
          break
        case 'size':
          const aSize = a.jarSize || a.zipSize || 0
          const bSize = b.jarSize || b.zipSize || 0
          comparison = aSize - bSize
          break
        default:
          comparison = 0
      }
      return sortOrder === 'desc' ? -comparison : comparison
    })

    return filtered
  }, [versionBuildsData, searchQuery, sortField, sortOrder])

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
      {/* Header */}
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/server/${serverId}/jars/${type}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to {type} Builds
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">
            Minecraft {version} - {type} Builds
          </h1>
          <p className="text-muted-foreground">
            {versionBuildsLoading
              ? 'Loading...'
              : versionBuildsError
              ? 'Error loading builds'
              : `${formatNumber(filteredResults.length)} builds available`}
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="space-y-4">
        {/* Search bar */}
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            type="text"
            placeholder="Search builds, versions, or changes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1"
          />
          <Button type="submit">
            <Search className="h-4 w-4" />
          </Button>
        </form>

        {/* Sort */}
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
      </div>

      {/* Results */}
      {versionBuildsLoading ? (
        <div className="text-center py-12">
          <Spinner className="w-8 h-8 animate-spin mx-auto" />
          <p className="text-muted-foreground mt-2">Loading builds...</p>
        </div>
      ) : versionBuildsError ? (
        <div className="text-center py-12">
          <p className="text-destructive">
            Error loading builds:{' '}
            {versionBuildsError instanceof Error
              ? versionBuildsError.message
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
        <div className="space-y-4">
          {filteredResults.map((build) => (
            <BuildCard
              key={build.id}
              build={build}
              serverId={serverId}
              type={type}
              version={version}
            />
          ))}
        </div>
      )}
    </div>
  )
}
