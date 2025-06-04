'use client'

import React from 'react'
import Link from 'next/link'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Spinner } from '@/components/ui/spinner'
import type { ModFile, FileReleaseType } from '@/api/v1/curseforge'
import { useParams } from 'next/navigation'

interface FilesTableProps {
  files: ModFile[]
  isLoading: boolean
}

// Format file size
const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
  } else if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  } else if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${bytes} B`
}

// Format download count with K notation
const formatDownloadCount = (count: number): string => {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`
  } else if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`
  }
  return count.toString()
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

// Get release type info
const getReleaseTypeInfo = (releaseType: FileReleaseType) => {
  switch (releaseType) {
    case 1: // Release
      return { label: 'Release', short: 'R', color: 'bg-green-500' }
    case 2: // Beta
      return { label: 'Beta', short: 'B', color: 'bg-purple-500' }
    case 3: // Alpha
      return { label: 'Alpha', short: 'A', color: 'bg-yellow-500' }
    default:
      return { label: 'Unknown', short: '?', color: 'bg-gray-500' }
  }
}

// File row component for desktop
function FileRow({ file }: { file: ModFile }) {
  const params = useParams()
  const serverId = params?.id as string
  const releaseInfo = getReleaseTypeInfo(file.releaseType)

  // Get mod loaders from sortable game versions
  const modLoaders = file.sortableGameVersions
    .filter((v) =>
      ['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(v.gameVersionName)
    )
    .map((v) => v.gameVersionName)

  return (
    <div className="border-b border-border hover:bg-muted/50 transition-colors">
      <Link
        href={`/server/${serverId}/mods/curseforge/${file.modId}/files/${file.id}`}
        className="block"
      >
        <div className="grid grid-cols-8 gap-4 px-4 py-1 items-center">
          {/* Type */}
          <div>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <div
                    className={`inline-flex items-center justify-center w-6 h-6 rounded text-white text-xs font-medium ${releaseInfo.color}`}
                  >
                    {releaseInfo.short}
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{releaseInfo.label}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* Name */}
          <div className="col-span-2">
            <div className="font-medium">{file.displayName}</div>
            {file.alternateFileId && (
              <div className="text-xs text-muted-foreground">
                + 1 server pack
              </div>
            )}
          </div>

          {/* Uploaded */}
          <div className="text-sm text-muted-foreground">
            {formatDate(file.fileDate)}
          </div>

          {/* Size */}
          <div className="text-sm">{formatFileSize(file.fileLength)}</div>

          {/* Game Ver. */}
          <div className="text-sm">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <span className="text-muted-foreground">
                    {file.gameVersions.filter(
                      (v) =>
                        !['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(v)
                    )[0] || 'Unknown'}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <div>
                    {file.gameVersions
                      .filter(
                        (v) =>
                          !['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(v)
                      )
                      .map((version, index) => (
                        <div key={index}>{version}</div>
                      ))}
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* Mod Loaders */}
          <div className="text-sm">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <span className="text-muted-foreground">
                    {modLoaders[0] || 'Unknown'}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <div>
                    {modLoaders.map((loader, index) => (
                      <div key={index}>{loader}</div>
                    ))}
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>

          {/* Downloads */}
          <div className="text-sm">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger>
                  <span className="text-muted-foreground">
                    {formatDownloadCount(file.downloadCount)}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{file.downloadCount.toLocaleString()}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </Link>
    </div>
  )
}

// File card component for mobile
function FileCard({ file }: { file: ModFile }) {
  const params = useParams()
  const serverId = params?.id as string
  const releaseInfo = getReleaseTypeInfo(file.releaseType)

  return (
    <Link
      href={`/server/${serverId}/mods/curseforge/${file.modId}/files/${file.id}`}
      className="block border-b p-4 hover:bg-muted/50 transition-colors"
    >
      <div className="font-medium mb-1">{file.displayName}</div>
      <div className="text-sm text-muted-foreground mb-2">
        Latest {releaseInfo.label.toLowerCase()}
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <div
                className={`inline-flex items-center justify-center w-5 h-5 rounded text-white text-xs font-medium ${releaseInfo.color}`}
              >
                {releaseInfo.short}
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>{releaseInfo.label}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <span>{file.gameVersions[0]}</span>
        <span className="text-blue-500">
          {
            file.sortableGameVersions.find(
              (v) => v.gameVersionName !== file.gameVersions[0]
            )?.gameVersionName
          }
        </span>
        <span>{formatDate(file.fileDate)}</span>
      </div>
    </Link>
  )
}

export default function FilesTable({ files, isLoading }: FilesTableProps) {
  if (isLoading) {
    return (
      <div className="text-center py-12">
        <div className="flex justify-center items-center mb-4">
          <Spinner />
        </div>
        <div className="text-muted-foreground">Loading files...</div>
      </div>
    )
  }

  if (!files.length) {
    return (
      <div className="text-center py-12">
        <div className="text-muted-foreground">No files found.</div>
      </div>
    )
  }

  return (
    <div>
      {/* Desktop Table */}
      <div className="hidden md:block">
        {/* Header */}
        <div className="grid grid-cols-8 gap-4 px-4 py-2 border-b bg-muted/30 text-sm font-medium text-muted-foreground">
          <div>Type</div>
          <div className="col-span-2">Name</div>
          <div>Uploaded</div>
          <div>Size</div>
          <div>Game Ver.</div>
          <div>Mod Loaders</div>
          <div>Downloads</div>
        </div>

        {/* Rows */}
        <div>
          {files.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden">
        {files.map((file) => (
          <FileCard key={file.id} file={file} />
        ))}
      </div>
    </div>
  )
}
