'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { browseBackup, BorgBrowseEntry } from '@/api/borg'
import { httpErrorToHuman } from '@/api/http'
import useSWR, { mutate } from 'swr'
import { ArrowUpDown, ArrowLeft, Download } from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useBackupSelectionStore } from '@/stores/backupSelectionStore'
import { toast } from 'sonner'
import Link from 'next/link'

// Components
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import BackupBrowserBreadcrumbs from './components/BackupBrowserBreadcrumbs'
import BackupBrowserRow from './components/BackupBrowserRow'
import BackupActionCheckbox from './components/BackupActionCheckbox'
import BackupMassActionsBar from './components/BackupMassActionsBar'
import { downloadBackupFiles } from '@/api/borg'

// Helper for sorting files (directories first, then alphabetically)
const sortFiles = (
  files: BorgBrowseEntry[],
  sortBy: string,
  sortOrder: 'asc' | 'desc'
): BorgBrowseEntry[] => {
  const sortedFiles = [...files].sort((a, b) => {
    // Always sort directories first
    if (a.is_directory !== b.is_directory) {
      return a.is_directory ? -1 : 1
    }

    // Then sort by the selected column
    switch (sortBy) {
      case 'name':
        return sortOrder === 'asc'
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name)
      case 'size':
        const aSize = a.size || 0
        const bSize = b.size || 0
        return sortOrder === 'asc' ? aSize - bSize : bSize - aSize
      case 'modified':
        const aModified = new Date(a.modified).getTime()
        const bModified = new Date(b.modified).getTime()
        return sortOrder === 'asc'
          ? aModified - bModified
          : bModified - aModified
      default:
        return 0
    }
  })

  return sortedFiles
}

// Custom fetcher for backup browsing
const backupBrowserFetcher = async (key: string) => {
  // Parse the JSON key
  const { serverUuid, backupName, path, token } = JSON.parse(key)

  // Validate token before making API call
  if (!token || token.trim() === '') {
    throw new Error('Authentication token is missing or empty')
  }

  const data = await browseBackup(serverUuid, backupName, path || '', token)
  return data.data
}

export default function BackupBrowserPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const searchParams = useSearchParams()
  const serverUuid = server?.uuid as string
  const serverId = server?.id as string

  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<string>('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  // Get backup name and path from URL params
  const backupName = searchParams?.get('backup')
  const currentPath = searchParams?.get('path') || ''

  // Backup selection store
  const { selectedItems, setSelectedItems, clearSelection } =
    useBackupSelectionStore()

  // Use SWR for data fetching
  const {
    data: browseData,
    isLoading,
    isValidating,
  } = useSWR(
    backupName && user?.token && user.token.trim() !== '' && serverUuid
      ? JSON.stringify({
          serverUuid,
          backupName,
          path: currentPath,
          token: user.token,
        })
      : null,
    backupBrowserFetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateIfStale: true,
      dedupingInterval: 5000,
      focusThrottleInterval: 10000,
      refreshInterval: 0,
      onError: (err) => {
        console.error('Failed to browse backup', err)
        setError(httpErrorToHuman(err))
      },
    }
  )

  // Clear selection when directory changes
  useEffect(() => {
    clearSelection()
  }, [currentPath, clearSelection])

  // Function to retry loading after an error
  const handleRetry = useCallback(() => {
    setError(null)
    if (backupName && user?.token && user.token.trim() !== '' && serverUuid) {
      const key = JSON.stringify({
        serverUuid,
        backupName,
        path: currentPath,
        token: user.token,
      })
      mutate(key)
    }
  }, [serverUuid, backupName, currentPath, user?.token])

  // Handle "select all" functionality
  const handleSelectAll = (checked: boolean) => {
    if (checked && browseData?.entries) {
      setSelectedItems(browseData.entries.map((entry) => entry.path))
    } else {
      clearSelection()
    }
  }

  // Determine if all files are selected
  const allItemsSelected =
    browseData?.entries &&
    browseData.entries.length > 0 &&
    selectedItems.length === browseData.entries.length &&
    browseData.entries.every((entry) => selectedItems.includes(entry.path))

  // Handle sorting
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(column)
      setSortOrder('asc')
    }
  }

  // Handle downloading entire current directory
  const handleDownloadDirectory = async () => {
    if (!user?.token || !user.token.trim() || !serverUuid || !backupName) return

    try {
      toast.info('Generating download link...')
      const paths = currentPath ? [currentPath] : []
      await downloadBackupFiles(serverUuid, backupName, paths, user.token)
      toast.success('Download started')
    } catch (error: unknown) {
      console.error('Error downloading directory:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to download directory'
      toast.error(errorMessage)
    }
  }

  if (!backupName) {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded bg-yellow-50 border border-yellow-300 text-yellow-700">
          <h3 className="text-lg font-medium mb-2">No backup selected</h3>
          <p>Please select a backup to browse its contents.</p>
          <Link href={`/server/${serverId}/borgbackups`}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Backups
            </Button>
          </Link>
        </div>
      </div>
    )
  }

  if (!user?.token || user.token.trim() === '') {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded bg-red-50 border border-red-300 text-red-700">
          <h3 className="text-lg font-medium mb-2">Authentication Required</h3>
          <p>
            You need to be logged in to browse backup contents. Please refresh
            the page or log in again.
          </p>
          <Link href={`/server/${serverId}/borgbackups`}>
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
        <div className="p-6 rounded bg-red-50 border border-red-300 text-red-700">
          <h3 className="text-lg font-medium mb-2">An error occurred</h3>
          <p>{error}</p>
          <div className="flex gap-2 mt-4">
            <Button variant="outline" onClick={handleRetry}>
              Retry
            </Button>
            <Link href={`/server/${serverId}/borgbackups`}>
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Backups
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6">
      <div className="flex flex-wrap-reverse md:flex-nowrap mb-4 md:mb-0 justify-between">
        <BackupBrowserBreadcrumbs
          backupName={backupName}
          currentPath={currentPath}
        />

        <div className="flex gap-2 mt-4 md:mt-0">
          <Link href={`/server/${serverId}/borgbackups`}>
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Backups
            </Button>
          </Link>
          <Button onClick={handleDownloadDirectory} variant="default">
            <Download className="h-4 w-4 mr-2" />
            Download {currentPath ? 'Directory' : 'Backup'}
          </Button>
        </div>
      </div>

      <div className="relative py-2">
        {isLoading && !browseData ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {!browseData?.entries?.length ? (
              <p className="text-sm text-gray-400 text-center py-8">
                This directory seems to be empty.
              </p>
            ) : (
              <div className="border rounded-md overflow-hidden">
                <div className="rounded bg-amber-50 p-3">
                  <p className="text-amber-800 text-sm text-center">
                    Browsing backup {backupName} in{' '}
                    <strong>read only mode</strong>.
                  </p>
                </div>
                {browseData.entries.length > 1250 && (
                  <div className="rounded bg-amber-50 p-3">
                    <p className="text-amber-800 text-sm text-center">
                      This directory is too large to display in the browser,
                      limiting the output to the first 1250 files.
                    </p>
                  </div>
                )}

                {/* Sorting Header */}
                <div className="flex items-center border-b bg-card text-sm text-muted-foreground">
                  <BackupActionCheckbox
                    checked={allItemsSelected}
                    onChange={handleSelectAll}
                    disabled={isLoading || !browseData?.entries?.length}
                  />
                  <div className="flex flex-1 w-0 items-center px-2 py-2 overflow-hidden">
                    <div className="flex-1 flex items-center">
                      <button
                        onClick={() => handleSort('name')}
                        className="flex items-center gap-1 hover:text-gray-700 cursor-pointer"
                      >
                        Name
                        {sortBy === 'name' && (
                          <ArrowUpDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <div className="w-1/6 text-right mr-4 hidden sm:block whitespace-nowrap">
                      <button
                        onClick={() => handleSort('size')}
                        className="hover:text-gray-700 cursor-pointer"
                      >
                        Size
                        {sortBy === 'size' && (
                          <ArrowUpDown className="h-4 w-4 inline-block ml-1" />
                        )}
                      </button>
                    </div>
                    <div className="w-1/5 text-right mr-4 hidden md:block whitespace-nowrap">
                      <button
                        onClick={() => handleSort('modified')}
                        className="hover:text-gray-700 cursor-pointer"
                      >
                        Modified
                        {sortBy === 'modified' && (
                          <ArrowUpDown className="h-4 w-4 inline-block ml-1" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="w-10 flex justify-center"></div>{' '}
                  {/* Space for actions */}
                </div>

                <div className="bg-card">
                  {sortFiles(
                    browseData.entries.slice(0, 1250),
                    sortBy,
                    sortOrder
                  ).map((entry) => (
                    <BackupBrowserRow
                      key={entry.path}
                      entry={entry}
                      backupName={backupName}
                      serverUuid={serverUuid}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Subtle loading indicator for background revalidation */}
        {isValidating && browseData && (
          <div className="absolute top-0 right-0 m-4 bg-white p-2 rounded-full shadow-md">
            <Spinner size="sm" />
          </div>
        )}
      </div>

      {/* Mass Actions Bar */}
      {backupName && (
        <BackupMassActionsBar
          backupName={backupName}
          onActionComplete={() => {
            // Optionally refresh the data or show success message
            // The component already handles success/error states
          }}
        />
      )}
    </div>
  )
}
