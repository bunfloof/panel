import React, { useState } from 'react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Download,
  Calendar,
  HardDrive,
  Gamepad2,
  ChevronDown,
  Monitor,
  Server,
  AlertTriangle,
  HardDriveDownload,
} from 'lucide-react'
import type { ModFile, ModDetails, FileReleaseType } from '@/api/v1/curseforge'
import SaveFileModal from './SaveFileModal'
import { useServerStore } from '@/stores/serverStore'

interface FileDetailsCardProps {
  file: ModFile | null
  mod: ModDetails
  isServerPackLoading?: boolean
  showServerPackLoader?: boolean
  changelog?: string
  changelogLoading?: boolean
  changelogError?: unknown
}

// Format file size
const formatFileSize = (bytes: number): string => {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
  } else if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  } else if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`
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

// Get category type name from website URL
const getCategoryTypeFromUrl = (websiteUrl: string): string => {
  try {
    const url = new URL(websiteUrl)
    const pathParts = url.pathname.split('/')
    const minecraftIndex = pathParts.indexOf('minecraft')

    if (minecraftIndex !== -1 && pathParts[minecraftIndex + 1]) {
      const categorySlug = pathParts[minecraftIndex + 1]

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

      return classMap[categorySlug] || categorySlug
    }
  } catch (error) {
    console.error('Error parsing website URL:', error)
  }

  return 'Unknown'
}

export default function FileDetailsCard({
  file,
  mod,
  isServerPackLoading,
  showServerPackLoader,
}: FileDetailsCardProps) {
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const { server } = useServerStore()

  // Get category type to check if this is a modpack
  const categoryType = getCategoryTypeFromUrl(mod.links.websiteUrl)
  const isModpack = categoryType === 'Modpacks'
  const isShader = categoryType === 'Shaders'

  // If file is null (still loading), show loading state
  if (!file) {
    return (
      <div className="border rounded-lg p-6 bg-card mb-6">
        <div className="space-y-6">
          {/* Title skeleton */}
          <div className="space-y-3">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>

          {/* Details list skeleton */}
          <div className="flex flex-wrap gap-4">
            <Skeleton className="h-6 w-6 rounded" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-18" />
            <Skeleton className="h-4 w-14" />
          </div>

          {/* File name section skeleton */}
          <div className="space-y-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-12 w-full" />
          </div>

          {/* Supported versions section skeleton */}
          <div className="space-y-3">
            <Skeleton className="h-6 w-40" />
            <div className="space-y-3">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-16" />
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-6 w-18" />
                </div>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-14" />
                  <Skeleton className="h-6 w-16" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const releaseInfo = getReleaseTypeInfo(file.releaseType)

  // Get mod loaders from sortable game versions
  const modLoaders = file.sortableGameVersions
    .filter((v) =>
      ['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(v.gameVersionName)
    )
    .map((v) => v.gameVersionName)

  // Get game versions (exclude mod loaders)
  const gameVersions = file.gameVersions.filter(
    (v) => !['NeoForge', 'Forge', 'Fabric', 'Quilt'].includes(v)
  )

  // Handle direct download to PC
  const handleDownloadToPC = () => {
    if (file?.downloadUrl) {
      // Create a temporary link and trigger download
      const link = document.createElement('a')
      link.href = file.downloadUrl
      link.download = file.fileName
      link.target = '_blank'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  // Handle save to server modal
  const handleSaveToServer = () => {
    setDropdownOpen(false) // Ensure dropdown closes
    setShowSaveModal(true)
  }

  return (
    <div className="border rounded-lg p-6 bg-card mb-6">
      {/* Server Pack Loading Indicator */}
      {showServerPackLoader && isServerPackLoading && (
        <div className="mb-6 space-y-3">
          <Skeleton className="h-8 w-3/4" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-24" />
          </div>
        </div>
      )}

      {/* File Info Section */}
      <section className="mb-6">
        <h2
          className="text-2xl font-bold mb-2 flex items-center gap-2"
          title={file.displayName}
        >
          {file.displayName}
          {file.isServerPack && (
            <Badge variant="secondary" className="text-xs">
              Server Pack
            </Badge>
          )}
        </h2>

        {/* Author */}
        <div className="mb-4">
          <div className="text-sm text-muted-foreground">
            By{' '}
            {mod.authors.map((author, index) => (
              <span key={author.id}>
                <a
                  href={author.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground hover:underline font-medium"
                >
                  {author.name}
                </a>
                {index < mod.authors.length - 1 && ', '}
              </span>
            ))}
          </div>
        </div>

        {/* Details List */}
        <ul className="flex flex-wrap items-center gap-4 text-sm">
          {/* Release Type */}
          <li>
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
          </li>

          {/* Uploaded Date */}
          <li className="flex items-center gap-1 text-muted-foreground">
            <Calendar className="w-3 h-3" />
            {formatDate(file.fileDate)}
          </li>

          {/* File Size */}
          <li className="flex items-center gap-1 text-muted-foreground">
            <HardDrive className="w-3 h-3" />
            {formatFileSize(file.fileLength)}
          </li>

          {/* Downloads */}
          <li className="flex items-center gap-1 text-muted-foreground">
            <Download className="w-3 h-3" />
            {formatDownloadCount(file.downloadCount)}
          </li>

          {/* Game Version */}
          <li className="flex items-center gap-1 text-muted-foreground">
            <Gamepad2 className="w-3 h-3" />
            {gameVersions[0] || 'Unknown'}
          </li>

          {/* Mod Loaders */}
          {modLoaders.map((loader) => (
            <li key={loader} className="text-muted-foreground">
              {loader}
            </li>
          ))}
        </ul>
      </section>

      {/* File Name Section */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
          File Name
        </h3>
        <p className="text-sm break-all bg-muted/50 p-3 rounded border font-mono">
          {file.fileName}
        </p>
      </section>

      {/* Supported Versions Section */}
      <section>
        <h3 className="text-lg font-semibold mb-3">Supported Versions</h3>
        <div className="space-y-3">
          {/* Game Versions */}
          {gameVersions.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-2">
                Game Versions
              </h4>
              <div className="flex flex-wrap gap-2">
                {gameVersions.map((version) => (
                  <Badge key={version} variant="outline" className="text-xs">
                    {version}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Mod Loaders */}
          {modLoaders.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-2">
                Mod Loaders
              </h4>
              <div className="flex flex-wrap gap-2">
                {modLoaders.map((loader) => (
                  <Badge key={loader} variant="outline" className="text-xs">
                    {loader}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Warning Section for shaders (highest priority) */}
      {file && isShader && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-red-800">
            <p className="font-medium mb-1">Shaders are Client-Side Only</p>
            <p>
              Shaders are client-side modifications that only work in the
              Minecraft client. They cannot be installed on servers and will not
              function in a server environment. Shaders must be installed
              individually by each player on their own client.
            </p>
          </div>
        </div>
      )}

      {/* Warning Section for non-modpacks (excluding shaders) */}
      {file && !isModpack && !isShader && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-red-800">
            <p className="font-medium mb-1">Not a Modpack</p>
            <p>
              This file is from a <strong>{categoryType}</strong>, not a
              modpack. Installing individual mods/plugins using the bulk
              installer may cause conflicts or issues. Please install this
              manually or use the appropriate installation method for{' '}
              {categoryType.toLowerCase()}. Click on download and save to server
              instead.
            </p>
          </div>
        </div>
      )}

      {/* Warning Section for non-server packs (only show if it's actually a modpack) */}
      {file && isModpack && !file.isServerPack && (
        <Alert className="mt-6 border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            <p className="font-medium mb-1">Not a Server Pack</p>
            <p>
              This file is not marked as a server pack. It may not contain the
              necessary server files and could cause installation issues. If a
              server pack exists for this modpack, you should install the server
              pack instead.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Download and Install Button Section */}
      {file && (
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
          <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center gap-2">
                <Download className="w-4 h-4" />
                Download
                <ChevronDown className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={handleDownloadToPC}
                className="flex items-center gap-2 cursor-pointer"
              >
                <Monitor className="w-4 h-4" />
                Save to PC
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleSaveToServer}
                className="flex items-center gap-2 cursor-pointer"
              >
                <Server className="w-4 h-4" />
                Save to server
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Link
            href={`/server/${server?.id}/mods/curseforge/install?project_id=${file.modId}&version_id=${file.id}`}
          >
            <Button className="flex items-center gap-2">
              <HardDriveDownload className="w-4 h-4" />
              Install
            </Button>
          </Link>
        </div>
      )}

      {/* Save File Modal */}
      {file && (
        <SaveFileModal
          open={showSaveModal}
          onOpenChange={setShowSaveModal}
          fileUrl={file.downloadUrl}
          fileName={file.fileName}
          onComplete={() => {
            // Optional: refresh file list or show notification
          }}
        />
      )}
    </div>
  )
}
