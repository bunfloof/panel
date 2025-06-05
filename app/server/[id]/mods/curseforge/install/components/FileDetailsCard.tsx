'use client'

import {
  Loader2,
  AlertTriangle,
  Download,
  Calendar,
  HardDrive,
  AlertCircle,
} from 'lucide-react'
import useSWR from 'swr'
import { getModFile } from '@/api/v1/curseforge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

interface FileDetailsCardProps {
  projectId: number | null
  versionId: number | null
  projectName?: string
}

export function FileDetailsCard({
  projectId,
  versionId,
  projectName,
}: FileDetailsCardProps) {
  // Don't fetch if we don't have both IDs or if versionId is "latest"
  const shouldFetch =
    projectId && versionId && versionId.toString() !== 'latest'

  const {
    data: fileData,
    error: fileError,
    isLoading: fileLoading,
  } = useSWR(
    shouldFetch ? ['mod-file', projectId, versionId] : null,
    () => getModFile(projectId!, versionId!),
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  )

  const file = fileData?.data

  if (!shouldFetch) {
    return null
  }

  // Show loading state
  if (fileLoading) {
    return (
      <div className="flex items-center gap-2 p-3 border rounded-lg bg-muted/50">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground">
          Loading file details...
        </span>
      </div>
    )
  }

  // Show error state
  if (fileError || !file) {
    return (
      <div className="p-3 border rounded-lg bg-destructive/10 border-destructive/20">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <p className="text-sm text-destructive font-medium">File not found</p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          File ID {versionId} does not exist for this modpack.
        </p>
      </div>
    )
  }

  // Helper functions
  const formatFileSize = (bytes: number): string => {
    const sizes = ['B', 'KB', 'MB', 'GB']
    if (bytes === 0) return '0 B'
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`
  }

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getReleaseTypeLabel = (releaseType: number): string => {
    const types = {
      1: 'R', // Release
      2: 'B', // Beta
      3: 'A', // Alpha
    }
    return types[releaseType as keyof typeof types] || 'Unknown'
  }

  const getReleaseTypeColor = (releaseType: number): string => {
    const colors = {
      1: 'bg-green-100 text-green-800 border-green-200', // Release
      2: 'bg-yellow-100 text-yellow-800 border-yellow-200', // Beta
      3: 'bg-red-100 text-red-800 border-red-200', // Alpha
    }
    return (
      colors[releaseType as keyof typeof colors] ||
      'bg-gray-100 text-gray-800 border-gray-200'
    )
  }

  // Get Minecraft version and mod loader
  const minecraftVersion =
    file.gameVersions.find((version: string) =>
      /^\d+\.\d+(\.\d+)?$/.test(version)
    ) || 'Unknown'

  const modLoader =
    file.gameVersions.find((version: string) =>
      ['Forge', 'Fabric', 'Quilt', 'NeoForge'].includes(version)
    ) || 'Unknown'

  // Determine display name based on whether it's a server pack
  const displayName =
    file.isServerPack && file.parentProjectFileId
      ? `${file.displayName} (${projectName || 'Modpack'} Server Pack)`
      : file.displayName

  return (
    <div className="space-y-3">
      <div className="border rounded-lg p-4 bg-background">
        <div className="space-y-3">
          {/* File name and type */}
          <div>
            <h3 className="font-semibold text-base">{displayName}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="text-xs">
                {file.isServerPack ? 'Server Pack' : 'Client Pack'}
              </Badge>
              <Badge
                variant="outline"
                className={`text-xs ${getReleaseTypeColor(file.releaseType)}`}
              >
                {getReleaseTypeLabel(file.releaseType)}
              </Badge>
            </div>
          </div>

          {/* File details grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>{formatDate(file.fileDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-muted-foreground" />
              <span>{formatFileSize(file.fileLength)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-muted-foreground" />
              <span>{file.downloadCount.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Version:</span>
              <span>{minecraftVersion}</span>
            </div>
          </div>

          {/* Game version and mod loader */}
          <div className="flex items-center gap-4 text-sm">
            <span>
              <strong>Mod Loader:</strong> {modLoader}
            </span>
            {projectName && (
              <span>
                <strong>By:</strong> {projectName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Warning for non-server packs */}
      {!file.isServerPack && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800">
            <strong>Warning:</strong> This file is not marked as a server pack.
            It may not contain the necessary server files and could cause
            installation issues.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
