'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { useFilesStore, cleanDirectoryPath } from '@/stores/filesStore'
import { useShallow } from 'zustand/react/shallow'
import { loadDirectory, FileObject } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import useSWR, { mutate } from 'swr'
import {
  ArrowUpDown,
  CopyIcon,
  Server,
  FilePlus,
  ExternalLink,
} from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { toast } from 'sonner'

// Components
import { Spinner } from '@/components/ui/spinner'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import FileManagerBreadcrumbs from './components/FileManagerBreadcrumbs'
import NewDirectoryButton from './components/NewDirectoryButton'
import UploadButton from './components/UploadButton'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import MassActionsBar from './components/MassActionsBar'
import FileObjectRow from './components/FileObjectRow'
import FileActionCheckbox from './components/FileActionCheckbox'

// Helper for sorting files (directories first, then alphabetically)
const sortFiles = (
  files: FileObject[],
  sortBy: string,
  sortOrder: 'asc' | 'desc'
): FileObject[] => {
  const sortedFiles = [...files].sort((a, b) => {
    // Always sort directories first
    if (a.isFile !== b.isFile) {
      return a.isFile ? 1 : -1
    }

    // Then sort by the selected column
    switch (sortBy) {
      case 'name':
        return sortOrder === 'asc'
          ? a.name.localeCompare(b.name)
          : b.name.localeCompare(a.name)
      case 'size':
        return sortOrder === 'asc' ? a.size - b.size : b.size - a.size
      case 'modified':
        return sortOrder === 'asc'
          ? a.modifiedAt.getTime() - b.modifiedAt.getTime()
          : b.modifiedAt.getTime() - a.modifiedAt.getTime()
      default:
        return 0
    }
  })

  return sortedFiles.filter(
    (file, index) => index === 0 || file.name !== sortedFiles[index - 1].name
  )
}

// Custom fetcher that uses our API
const directoryFetcher = async (key: string) => {
  const [serverId, directory] = key.split('::')
  const data = await loadDirectory(serverId, directory)
  return data
}

export default function FilesPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const searchParams = useSearchParams()
  const serverId = server?.uuid as string

  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<string>('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  // Files state management - use useShallow to prevent re-renders from upload progress
  const { directory, selectedFiles, setDirectory, setSelectedFiles } =
    useFilesStore(
      useShallow((state) => ({
        directory: state.directory,
        selectedFiles: state.selectedFiles,
        setDirectory: state.setDirectory,
        setSelectedFiles: state.setSelectedFiles,
      }))
    )

  // Copy to clipboard function
  const copyToClipboard = (text: string, message = 'Copied to clipboard') => {
    navigator.clipboard.writeText(text)
    toast.success(message)
  }

  // SFTP Popover component - memoized to prevent re-creation on store updates
  const SftpButton = useMemo(
    () => (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="w-full sm:w-auto">
            <Server className="h-4 w-4 mr-2" />
            SFTP
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80" align="end">
          <div className="space-y-4">
            <h3 className="font-semibold text-lg flex flex-wrap items-baseline gap-2">
              SFTP Details
              <small className="text-muted-foreground font-normal flex flex-wrap items-center gap-x-2 min-w-0 shrink relative">
                <a
                  href="https://filezilla-project.org/download.php?type=client"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground whitespace-nowrap inline-flex items-center gap-1"
                >
                  FileZilla
                  <ExternalLink size={12} className="opacity-80" />
                </a>
                <a
                  href="https://winscp.net/eng/download.php"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground whitespace-nowrap inline-flex items-center gap-1"
                >
                  WinSCP
                  <ExternalLink size={12} className="opacity-80" />
                </a>
              </small>
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-muted-foreground block mb-1">
                  Server Address
                </label>
                <div className="relative group">
                  <input
                    type="text"
                    value={
                      server?.sftpDetails
                        ? `sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`
                        : ''
                    }
                    readOnly
                    onClick={() =>
                      server?.sftpDetails &&
                      copyToClipboard(
                        `sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`
                      )
                    }
                    className="w-full p-2 pr-8 bg-primary-foreground border rounded-md cursor-pointer hover:bg-muted/50 transition-colors"
                  />
                  <button
                    onClick={() =>
                      server?.sftpDetails &&
                      copyToClipboard(
                        `sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`
                      )
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <CopyIcon size={16} />
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground block mb-1">
                  Username
                </label>
                <div className="relative group">
                  <input
                    type="text"
                    value={
                      user && server ? `${user.username}.${server.id}` : ''
                    }
                    readOnly
                    onClick={() =>
                      user &&
                      server &&
                      copyToClipboard(`${user.username}.${server.id}`)
                    }
                    className="w-full p-2 pr-8 bg-primary-foreground border rounded-md cursor-pointer hover:bg-muted/50 transition-colors"
                  />
                  <button
                    onClick={() =>
                      user &&
                      server &&
                      copyToClipboard(`${user.username}.${server.id}`)
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <CopyIcon size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground p-3 border-l-4 border-primary/70 bg-muted/20 rounded">
              <span>
                Your SFTP password is the same as the password you use to access
                this panel.
              </span>
              <a
                href={
                  user && server
                    ? `sftp://${user.username}.${server.id}@${server.sftpDetails.ip}:${server.sftpDetails.port}`
                    : '#'
                }
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-8 px-3 ml-4"
              >
                Launch SFTP
              </a>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    ),
    [server, user, copyToClipboard]
  )

  // Extract directory from URL query parameters and update state
  useEffect(() => {
    const dirParam = searchParams?.get('dir')
    if (dirParam) {
      // Clean and set the directory path
      setDirectory(cleanDirectoryPath(dirParam))
    } else {
      // Reset to root if no directory is specified
      setDirectory('/')
    }
  }, [searchParams, setDirectory])

  // Use SWR for data fetching with the directory
  const {
    data: files,
    isLoading,
    isValidating,
    mutate: revalidateFiles,
  } = useSWR(`${serverId}::${directory}`, directoryFetcher, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    revalidateIfStale: true,
    dedupingInterval: 2000,
    focusThrottleInterval: 2000,
    refreshInterval: 0,
    onError: (err) => {
      console.error('Failed to load directory', err)
      setError(httpErrorToHuman(err))
    },
  })

  // Revalidate on window blur (unfocus) as well
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        revalidateFiles()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [revalidateFiles])

  // Reset selection when directory changes
  useEffect(() => {
    setSelectedFiles([])
  }, [directory, setSelectedFiles])

  // Updated onSelectAllClick in FilesPage
  const onSelectAllClick = (checked: boolean) => {
    if (checked) {
      setSelectedFiles(files?.map((file) => file.name) || [])
    } else {
      setSelectedFiles([])
    }
  }

  // Determine if all files are selected
  const allFilesSelected =
    files && files.length > 0 && selectedFiles.length === files.length

  // Optimistic operations handler
  const handleFileOperation = useCallback(
    (operation: 'delete' | 'add' | 'update', fileNames: string[]) => {
      const cacheKey = `${serverId}::${directory}`

      // For delete operations, optimistically update the UI
      if (operation === 'delete' && files) {
        const fileNameSet = new Set(fileNames)
        const updatedFiles = files.filter((file) => !fileNameSet.has(file.name))

        // Tell SWR to use our optimistic data and then revalidate
        mutate(cacheKey, updatedFiles, {
          revalidate: true,
          populateCache: true,
        })
      }
      // For other operations just revalidate
      else {
        mutate(cacheKey)
      }
    },
    [files, directory, serverId]
  )

  // Function to retry loading after an error
  const handleRetry = useCallback(() => {
    setError(null)
    mutate(`${serverId}::${directory}`)
  }, [serverId, directory])

  // Handle sorting
  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(column)
      setSortOrder('asc')
    }
  }

  if (error) {
    return (
      <div className="p-6 rounded bg-red-50 border border-red-300 text-red-700">
        <h3 className="text-lg font-medium mb-2">An error occurred</h3>
        <p>{error}</p>
        <Button variant="outline" onClick={handleRetry} className="mt-4">
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4">
      <div className="flex flex-wrap-reverse md:flex-nowrap md:mb-0 justify-between">
        <FileManagerBreadcrumbs />

        <div className="grid grid-cols-2 sm:flex gap-2 w-full md:w-auto justify-end mb-2 md:mb-0">
          <div className="col-span-1">{SftpButton}</div>
          <NewDirectoryButton
            onComplete={() => handleFileOperation('add', [])}
            className="col-span-1"
          />
          <UploadButton
            onUploadComplete={() => handleFileOperation('add', [])}
            className="col-span-1"
          />
          <Link
            href={`/server/${serverId}/files/new${
              directory !== '/' ? `?dir=${directory}` : ''
            }`}
            className="col-span-1"
          >
            <Button variant="outline" size="sm" className="w-full sm:w-auto">
              <FilePlus className="h-4 w-4 mr-2" />
              New File
            </Button>
          </Link>
        </div>
      </div>

      <div className="relative py-2">
        {isLoading && !files ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {!files?.length ? (
              <p className="text-sm text-gray-400 text-center py-8">
                This directory seems to be empty.
              </p>
            ) : (
              <div className="border rounded-lg overflow-hidden bg-card">
                {files.length > 250 && (
                  <div className="rounded bg-amber-50 mb-4 p-3">
                    <p className="text-amber-800 text-sm text-center">
                      Please use an SFTP client like FileZilla or WinSCP. This directory is too large to display in the browser,
                      limiting the output to the first 250 files.
                    </p>
                  </div>
                )}

                {/* Sorting Header */}
                <div className="flex items-center border-b py-2 bg-card text-sm text-muted-foreground">
                  <FileActionCheckbox
                    checked={allFilesSelected}
                    onChange={onSelectAllClick}
                    disabled={isLoading || !files?.length}
                  />
                  <div className="flex-1 flex items-center px-2">
                    <button
                      onClick={() => handleSort('name')}
                      className="flex items-center gap-1 hover:text-gray-700 cursor-pointer"
                    >
                      Name
                      {sortBy === 'name' && <ArrowUpDown className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="w-24 text-right px-2 hidden sm:block shrink-0">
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
                  <div className="w-48 text-right px-2 hidden md:block shrink-0">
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
                  <div className="w-10 shrink-0"></div>
                </div>

                <div className="bg-card">
                  {sortFiles(files.slice(0, 250), sortBy, sortOrder).map(
                    (file) => (
                      <FileObjectRow
                        key={file.key}
                        file={file}
                        onAction={(action, fileNames) => {
                          if (action === 'delete') {
                            handleFileOperation(
                              'delete',
                              fileNames || [file.name]
                            )
                          } else {
                            handleFileOperation('update', fileNames || [])
                          }
                        }}
                      />
                    )
                  )}
                </div>

                <MassActionsBar
                  onActionComplete={(action, files) => {
                    if (action === 'delete') {
                      handleFileOperation('delete', files)
                    } else {
                      handleFileOperation('update', [])
                    }
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
