'use client'

import React, { useState, useMemo } from 'react'
import { useParams } from 'next/navigation'
import useSWR from 'swr'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getModFiles,
  getModFile,
  getModFileChangelog,
  getMod,
} from '@/api/v1/curseforge'
import FilesTable from '../files/components/FilesTable'
import FilesFilters from '../files/components/FilesFilters'
import FilesPagination from '../files/components/FilesPagination'
import FileDetailsCard from '../files/components/FileDetailsCard'
import FileChangelog from '../files/components/FileChangelog'
import { Spinner } from '@/components/ui/spinner'

// SWR configuration for better performance
const swrConfig = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  dedupingInterval: 60000, // 1 minute
}

export default function ModFiles() {
  const params = useParams()
  const serverId = params?.id as string
  const projectId = parseInt(params?.projectId as string)
  const fileId = params?.fileId ? parseInt(params?.fileId as string) : null

  // State for files list view
  const [currentPage, setCurrentPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [selectedGameVersion, setSelectedGameVersion] = useState('all')
  const [selectedModLoader, setSelectedModLoader] = useState('all')

  // Fetch mod details (needed for both views)
  const {
    data: modData,
    error: modError,
    isLoading: modLoading,
  } = useSWR(
    projectId ? ['mod-details', projectId] : null,
    () => getMod(projectId),
    swrConfig
  )

  // Fetch single file details when fileId is present
  const {
    data: fileData,
    error: fileError,
    isLoading: fileLoading,
  } = useSWR(
    projectId && fileId ? ['mod-file', projectId, fileId] : null,
    () => getModFile(projectId, fileId!),
    swrConfig
  )

  // Fetch changelog when viewing file details
  const {
    data: changelogData,
    error: changelogError,
    isLoading: changelogLoading,
  } = useSWR(
    projectId && fileId ? ['mod-file-changelog', projectId, fileId] : null,
    () => getModFileChangelog(projectId, fileId!),
    swrConfig
  )

  // Fetch files with current filters (for list view)
  const {
    data: filesData,
    error: filesError,
    isLoading: filesLoading,
  } = useSWR(
    projectId && !fileId
      ? [
          'mod-files',
          projectId,
          currentPage,
          pageSize,
          selectedGameVersion,
          selectedModLoader,
        ]
      : null,
    () =>
      getModFiles(projectId, {
        index: currentPage,
        pageSize,
        gameVersion:
          selectedGameVersion === 'all' ? undefined : selectedGameVersion,
      }),
    swrConfig
  )

  // Fetch server pack file if viewing a client pack
  const {
    data: serverPackData,
    error: serverPackError,
    isLoading: serverPackLoading,
  } = useSWR(
    projectId &&
      fileId &&
      fileData?.data &&
      !fileData.data.isServerPack &&
      fileData.data.serverPackFileId
      ? ['mod-file', projectId, fileData.data.serverPackFileId]
      : null,
    () => {
      if (!fileData?.data?.serverPackFileId) return null
      return getModFile(projectId, fileData.data.serverPackFileId)
    },
    swrConfig
  )

  // Fetch changelog for server pack if needed
  const {
    data: serverPackChangelogData,
    error: serverPackChangelogError,
    isLoading: serverPackChangelogLoading,
  } = useSWR(
    projectId &&
      fileId &&
      fileData?.data &&
      !fileData.data.isServerPack &&
      fileData.data.serverPackFileId
      ? ['mod-file-changelog', projectId, fileData.data.serverPackFileId]
      : null,
    () => {
      if (!fileData?.data?.serverPackFileId) return null
      return getModFileChangelog(projectId, fileData.data.serverPackFileId)
    },
    swrConfig
  )

  const mod = modData?.data
  const file = fileData?.data
  const changelog = changelogData?.data
  const allFiles = filesData?.data || []
  const serverPack = serverPackData?.data
  const serverPackChangelog = serverPackChangelogData?.data

  // Extract unique game versions and mod loaders from files for filters
  const { gameVersions, modLoaders } = useMemo(() => {
    if (!filesData?.data) return { gameVersions: [], modLoaders: [] }

    const allGameVersions = new Set<string>()
    const allModLoaders = new Set<string>()

    filesData.data.forEach((file) => {
      file.gameVersions.forEach((version) => {
        if (
          version &&
          version !== 'NeoForge' &&
          version !== 'Forge' &&
          version !== 'Fabric' &&
          version !== 'Quilt'
        ) {
          allGameVersions.add(version)
        }
      })
      file.sortableGameVersions.forEach((version) => {
        if (
          version.gameVersionName &&
          ['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(
            version.gameVersionName
          )
        ) {
          allModLoaders.add(version.gameVersionName)
        }
      })
    })

    return {
      gameVersions: Array.from(allGameVersions).sort((a, b) => {
        const aNum = a
          .split('.')
          .map((n) => parseInt(n))
          .join('')
        const bNum = b
          .split('.')
          .map((n) => parseInt(n))
          .join('')
        return bNum.localeCompare(aNum)
      }),
      modLoaders: Array.from(allModLoaders),
    }
  }, [filesData])

  // Handle filter changes
  const handleGameVersionChange = (version: string) => {
    setSelectedGameVersion(version)
    setCurrentPage(0)
  }

  const handleModLoaderChange = (loader: string) => {
    setSelectedModLoader(loader)
    setCurrentPage(0)
  }

  // Handle pagination
  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handlePageSizeChange = (size: number) => {
    setPageSize(size)
    setCurrentPage(0)
  }

  // Calculate pagination values
  const totalPages = filesData
    ? Math.ceil(filesData.pagination.totalCount / filesData.pagination.pageSize)
    : 0

  if (filesError) {
    return (
      <div className="text-center py-12">
        <div className="text-destructive">
          Failed to load files: {filesError.message}
        </div>
      </div>
    )
  }

  // File Details View
  if (fileId) {
    if (fileLoading || modLoading) {
      return (
        <div className="text-center py-12">
          <div className="flex justify-center items-center mb-4">
            <Spinner />
          </div>
          <div className="text-muted-foreground">Loading file details...</div>
        </div>
      )
    }

    if (fileError || !file || modError || !mod) {
      return (
        <div className="text-center py-12">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">File Not Found</h3>
            <p className="text-muted-foreground">
              The file you're looking for doesn't exist or has been removed.
            </p>
            <Button asChild>
              <Link
                href={`/server/${serverId}/mods/curseforge/${projectId}/files`}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Files
              </Link>
            </Button>
          </div>
        </div>
      )
    }

    // Compose cards to show: server pack (if available and not viewing a server pack), then the current file
    const cardsToShow = []

    // Check if we should show/load a server pack
    const shouldShowServerPack = !file.isServerPack && file.serverPackFileId

    if (shouldShowServerPack) {
      cardsToShow.push({
        file: serverPack || null, // null when still loading
        changelog: serverPackChangelog,
        isServerPack: true,
        isLoading: serverPackLoading,
      })
    }

    // Always show the current file (unless it's the same as the server pack)
    if (!file.isServerPack || !serverPack || file.id !== serverPack.id) {
      cardsToShow.push({
        file,
        changelog,
        isServerPack: file.isServerPack,
        isLoading: false,
      })
    }

    return (
      <div className="space-y-6">
        {/* Back to Files Button */}
        <div>
          <Button variant="ghost" size="sm" asChild>
            <Link
              href={`/server/${serverId}/mods/curseforge/${projectId}/files`}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Files
            </Link>
          </Button>
        </div>

        {/* File Details Cards and Changelogs */}
        {cardsToShow.map((card, idx) => (
          <div key={card.file?.id || idx} className="space-y-4">
            <FileDetailsCard
              file={card.file}
              mod={mod}
              isServerPackLoading={card.isServerPack && card.isLoading}
              showServerPackLoader={card.isServerPack && card.isLoading}
            />
            {card.file && (
              <FileChangelog
                changelog={card.changelog}
                isLoading={
                  card.isServerPack
                    ? serverPackChangelogLoading
                    : changelogLoading
                }
                error={
                  card.isServerPack ? serverPackChangelogError : changelogError
                }
              />
            )}
          </div>
        ))}
      </div>
    )
  }

  // Files List View (default)
  return (
    <div className="border rounded-lg overflow-hidden">
      {/* Filters */}
      <FilesFilters
        gameVersions={gameVersions}
        modLoaders={modLoaders}
        selectedGameVersion={selectedGameVersion}
        selectedModLoader={selectedModLoader}
        onGameVersionChange={handleGameVersionChange}
        onModLoaderChange={handleModLoaderChange}
      />

      {/* Top Pagination */}
      {filesData && (
        <FilesPagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalCount={filesData.pagination.totalCount}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          position="top"
        />
      )}

      {/* Files Table */}
      <FilesTable files={filesData?.data || []} isLoading={filesLoading} />

      {/* Bottom Pagination */}
      {filesData && (
        <FilesPagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalCount={filesData.pagination.totalCount}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          position="bottom"
        />
      )}
    </div>
  )
}
