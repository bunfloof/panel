'use client'

import { useState, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import useSWR from 'swr'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import {
  browseSnapshot,
  downloadFromSnapshot,
  KopiaBrowseEntry,
  KopiaBrowseResponse,
  KopiaSnapshot,
} from '@/api/kopia'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  ArrowLeft,
  ArrowUpDown,
  Download,
  RotateCcw,
  FolderOpen,
} from 'lucide-react'
import { toast } from 'sonner'
import { KopiaBrowseBreadcrumbs } from './components/KopiaBrowseBreadcrumbs'
import { KopiaBrowseRow } from './components/KopiaBrowseRow'
import { KopiaRestoreDialog } from '../components/KopiaRestoreDialog'
import { formatBytes } from '../components/utils'

// Sorting helper
function sortEntries(
  entries: KopiaBrowseEntry[],
  sortBy: string,
  sortOrder: 'asc' | 'desc'
): KopiaBrowseEntry[] {
  return [...entries].sort((a, b) => {
    // Directories always first
    if (a.type !== b.type) {
      return a.type === 'directory' ? -1 : 1
    }

    switch (sortBy) {
      case 'name':
        return sortOrder === 'asc'
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name)
      case 'size':
        const aSize =
          a.type === 'directory' ? a.summary?.size || 0 : a.size || 0
        const bSize =
          b.type === 'directory' ? b.summary?.size || 0 : b.size || 0
        return sortOrder === 'asc' ? aSize - bSize : bSize - aSize
      case 'modified':
        const aTime = new Date(a.modified).getTime()
        const bTime = new Date(b.modified).getTime()
        return sortOrder === 'asc' ? aTime - bTime : bTime - aTime
      default:
        return 0
    }
  })
}

// SWR fetcher
const browseFetcher = async (key: string): Promise<KopiaBrowseResponse> => {
  const { serverUuid, snapshotId, objectId, token } = JSON.parse(key)
  return browseSnapshot(serverUuid, snapshotId, token, objectId || undefined)
}

export default function KopiaBrowsePage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const searchParams = useSearchParams()

  const snapshotId = searchParams?.get('snapshot') || ''
  const objectId = searchParams?.get('object_id') || ''
  const pathParam = searchParams?.get('path') || ''

  const [sortBy, setSortBy] = useState('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [showRestoreDialog, setShowRestoreDialog] = useState(false)
  const [restoreObjectId, setRestoreObjectId] = useState<string | undefined>(
    undefined
  )

  const serverUuid = server?.uuid
  const serverId = server?.id
  const token = user?.token

  // Build path stack for breadcrumbs
  const pathStack = useMemo(() => {
    if (!pathParam) return []

    const parts = pathParam.split('/')
    // We'd need to track object IDs for each level, but we only have the current one
    // For now, just show names (clicking will require re-navigation)
    return parts.map((name: string, index: number) => ({
      name,
      objectId: index === parts.length - 1 ? objectId : null,
    }))
  }, [pathParam, objectId])

  // SWR key
  const swrKey = useMemo(() => {
    if (!serverUuid || !snapshotId || !token) return null
    return JSON.stringify({ serverUuid, snapshotId, objectId, token })
  }, [serverUuid, snapshotId, objectId, token])

  const {
    data: browseData,
    error,
    isLoading,
    isValidating,
  } = useSWR(swrKey, browseFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 5000,
  })

  // Sorted entries
  const sortedEntries = useMemo(() => {
    if (!browseData?.entries) return []
    return sortEntries(browseData.entries, sortBy, sortOrder)
  }, [browseData?.entries, sortBy, sortOrder])

  // Create a mock snapshot object for the restore dialog
  const mockSnapshot: KopiaSnapshot | null = useMemo(() => {
    if (!snapshotId || !browseData) return null
    return {
      id: snapshotId,
      description: '',
      start_time: new Date().toISOString(),
      end_time: new Date().toISOString(),
      incomplete_reason: null,
      root_entry: objectId || browseData.object_id || '',
      retention_reasons: [],
      pins: [],
      is_pinned: false,
      summary: browseData.summary || { size: 0, files: 0, dirs: 0 },
    }
  }, [snapshotId, objectId, browseData])

  // Sorting
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(column)
      setSortOrder('asc')
    }
  }

  // Download current directory
  const handleDownload = () => {
    if (!serverUuid || !snapshotId) return

    // Download current directory (use current objectId or root)
    const downloadId = objectId || browseData?.object_id
    if (downloadId) {
      // Use folder name if in subdirectory, otherwise use snapshot info
      const filename = pathParam
        ? `${pathParam.split('/').pop()}.zip`
        : `backup_${snapshotId.slice(0, 8)}.zip`
      downloadFromSnapshot(serverUuid, snapshotId, downloadId, filename)
      toast.success('Download started')
    }
  }

  // Error state
  if (!snapshotId) {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded-lg bg-yellow-50 border border-yellow-300 text-yellow-700 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-400">
          <h3 className="text-lg font-medium mb-2">No snapshot selected</h3>
          <p>Please select a backup to browse its contents.</p>
          <Link href={`/server/${serverId}/kopiabackups`}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Backups
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded-lg bg-red-50 border border-red-300 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400">
          <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
          <p>Please refresh the page or log in again.</p>
          <Link href={`/server/${serverId}/kopiabackups`}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Backups
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded-lg bg-red-50 border border-red-300 text-red-700 dark:bg-red-900/20 dark:border-red-700 dark:text-red-400">
          <h3 className="text-lg font-medium mb-2">Failed to browse backup</h3>
          <p>{error.message || 'An error occurred'}</p>
          <Link href={`/server/${serverId}/kopiabackups`}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Backups
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4">
      {/* Header */}
      <div className="flex flex-wrap-reverse md:flex-nowrap gap-4 mb-4 justify-between items-center">
        <KopiaBrowseBreadcrumbs snapshotId={snapshotId} pathStack={pathStack} />

        <div className="flex gap-2">
          <Link href={`/server/${serverId}/kopiabackups`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
          </Link>
          <Button variant="outline" onClick={handleDownload} size="sm">
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setRestoreObjectId(objectId || undefined)
              setShowRestoreDialog(true)
            }}
            size="sm"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Restore
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="relative">
        {isLoading && !browseData ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        ) : !browseData?.entries?.length ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <FolderOpen className="h-12 w-12 mb-4" />
            <p>This directory is empty</p>
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden bg-card">
            {/* Read-only notice */}
            <div className="bg-amber-50 dark:bg-amber-900/20 p-3 border-b">
              <p className="text-amber-800 dark:text-amber-400 text-sm text-center">
                Browsing snapshot{' '}
                <code className="font-mono">{snapshotId}</code> in{' '}
                <strong>read-only mode</strong>
              </p>
            </div>

            {/* Summary */}
            {browseData.summary && (
              <div className="bg-muted/50 px-4 py-2 border-b text-sm text-muted-foreground">
                {formatBytes(browseData.summary.size)} total •{' '}
                {browseData.summary.files.toLocaleString()} files •{' '}
                {browseData.summary.dirs.toLocaleString()} directories
              </div>
            )}

            {/* Table Header */}
            <div className="flex items-center border-b bg-muted/30 text-sm text-muted-foreground">
              <div className="flex-1 flex items-center px-4 py-2">
                <button
                  onClick={() => handleSort('name')}
                  className="flex items-center gap-1 hover:text-foreground cursor-pointer"
                >
                  Name
                  {sortBy === 'name' && <ArrowUpDown className="h-4 w-4" />}
                </button>
              </div>
              <div className="w-24 text-right px-2 hidden sm:block shrink-0">
                <button
                  onClick={() => handleSort('size')}
                  className="hover:text-foreground cursor-pointer"
                >
                  Size
                  {sortBy === 'size' && (
                    <ArrowUpDown className="h-4 w-4 inline-block ml-1" />
                  )}
                </button>
              </div>
              <div className="w-48 text-right px-2 hidden md:block shrink-0">
                <button
                  onClick={() => handleSort('modified')}
                  className="hover:text-foreground cursor-pointer"
                >
                  Modified
                  {sortBy === 'modified' && (
                    <ArrowUpDown className="h-4 w-4 inline-block ml-1" />
                  )}
                </button>
              </div>
              <div className="w-28 text-right px-2 hidden lg:block shrink-0">
                Files
              </div>
              <div className="w-10 shrink-0"></div>
            </div>

            {/* Entries */}
            <div>
              {sortedEntries.slice(0, 1000).map((entry) => (
                <KopiaBrowseRow
                  key={entry.object_id}
                  entry={entry}
                  snapshotId={snapshotId}
                  currentPath={pathParam}
                  onRestore={(id) => {
                    setRestoreObjectId(id)
                    setShowRestoreDialog(true)
                  }}
                />
              ))}
            </div>

            {sortedEntries.length > 1000 && (
              <div className="bg-amber-50 dark:bg-amber-900/20 p-3 border-t">
                <p className="text-amber-800 dark:text-amber-400 text-sm text-center">
                  Showing first 1000 of {sortedEntries.length} entries
                </p>
              </div>
            )}
          </div>
        )}

        {/* Loading overlay for revalidation */}
        {isValidating && browseData && (
          <div className="absolute top-0 right-0 m-4">
            <Spinner size="sm" />
          </div>
        )}
      </div>

      {/* Restore Dialog */}
      <KopiaRestoreDialog
        snapshot={mockSnapshot}
        open={showRestoreDialog}
        onOpenChange={(open) => {
          setShowRestoreDialog(open)
          if (!open) setRestoreObjectId(undefined)
        }}
        initialObjectId={restoreObjectId}
      />
    </div>
  )
}
