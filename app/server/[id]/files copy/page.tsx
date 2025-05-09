'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { useFilesStore, cleanDirectoryPath } from '@/stores/filesStore'
import { loadDirectory, FileObject } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import useSWR, { mutate, SWRConfig } from 'swr'

// Components
import { Spinner } from '@/components/ui/spinner'
import FileManagerBreadcrumbs from './components/FileManagerBreadcrumbs'
import NewDirectoryButton from './components/NewDirectoryButton'
import UploadButton from './components/UploadButton'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import FileManagerStatus from './components/FileManagerStatus'
import MassActionsBar from './components/MassActionsBar'
import FileObjectRow from './components/FileObjectRow'
import FileActionCheckbox from './components/FileActionCheckbox'

// Helper for sorting files (directories first, then alphabetically)
const sortFiles = (files: FileObject[]): FileObject[] => {
  const sortedFiles: FileObject[] = files
    .sort((a, b) => a.name.localeCompare(b.name))
    .sort((a, b) => (a.isFile === b.isFile ? 0 : a.isFile ? 1 : -1))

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
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()
  const serverId = params.id

  const [error, setError] = useState<string | null>(null)

  // Files state management
  const { directory, selectedFiles, setDirectory, setSelectedFiles } =
    useFilesStore()

  // Extract directory from URL query parameters and update state
  useEffect(() => {
    const dirParam = searchParams.get('dir')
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
  } = useSWR(`${serverId}::${directory}`, directoryFetcher, {
    revalidateOnFocus: false, // Don't revalidate on focus to prevent unnecessary requests
    revalidateOnReconnect: false, // Don't revalidate on reconnect
    revalidateIfStale: true,
    dedupingInterval: 5000, // Prevent multiple requests within 5 seconds
    focusThrottleInterval: 10000, // If focus events happen rapidly, only revalidate at most once every 10 seconds
    refreshInterval: 0, // Don't automatically refresh
    onError: (err) => {
      console.error('Failed to load directory', err)
      setError(httpErrorToHuman(err))
    },
  })

  // Reset selection when directory changes
  useEffect(() => {
    setSelectedFiles([])
  }, [directory, setSelectedFiles])

  // Function to handle "select all" checkbox
  const onSelectAllClick = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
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
    <div className="container mx-auto py-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          <h2 className="text-2xl font-bold mb-6">File Manager</h2>

          <div className="flex flex-wrap-reverse md:flex-nowrap mb-4">
            <FileManagerBreadcrumbs
              renderLeft={
                <div className="mx-4">
                  <FileActionCheckbox
                    checked={allFilesSelected}
                    onChange={onSelectAllClick}
                    disabled={isLoading || !files?.length}
                  />
                </div>
              }
            />

            <div className="flex mt-4 md:mt-0 space-x-2">
              <FileManagerStatus />
              <NewDirectoryButton
                onComplete={() => handleFileOperation('add', [])}
              />
              <UploadButton
                onUploadComplete={() => handleFileOperation('add', [])}
              />
              <Link
                href={`/server/${serverId}/files/new${
                  directory !== '/' ? `?dir=${directory}` : ''
                }`}
              >
                <Button>New File</Button>
              </Link>
            </div>
          </div>

          <div className="relative">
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
                  <div className="animate-fade-in">
                    {files.length > 250 && (
                      <div className="rounded bg-amber-50 mb-4 p-3">
                        <p className="text-amber-800 text-sm text-center">
                          This directory is too large to display in the browser,
                          limiting the output to the first 250 files.
                        </p>
                      </div>
                    )}

                    <div className="border rounded-md">
                      {sortFiles(files.slice(0, 250)).map((file) => (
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
                      ))}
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

            {/* Subtle loading indicator for background revalidation */}
            {isValidating && files && (
              <div className="absolute top-0 right-0 m-4 bg-white p-2 rounded-full shadow-md">
                <Spinner size="sm" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
