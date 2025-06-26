/* eslint-disable @next/next/no-img-element */
import React, { useState, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { getTypes, getVersionBuilds } from '@/api/v1/mcjars'
import type {
  ServerTypeKey,
  VersionBuildInfo,
  ServerType,
} from '@/api/v1/mcjars'

interface JarHeaderProps {
  type: ServerTypeKey
  version: string
  buildId: string
  jarName: string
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

export function JarHeader({ type, version, buildId, jarName }: JarHeaderProps) {
  const [buildInfo, setBuildInfo] = useState<VersionBuildInfo | null>(null)
  const [typeInfo, setTypeInfo] = useState<ServerType | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchBuildAndTypeInfo = async () => {
      try {
        setLoading(true)

        // Fetch build details and type info in parallel
        const [versionBuildsData, typesData] = await Promise.all([
          getVersionBuilds(type, version),
          getTypes(),
        ])

        // Find the specific build by ID
        const build = versionBuildsData.builds.find(
          (b) => b.id === parseInt(buildId)
        )
        setBuildInfo(build || null)

        // Find the server type info
        let serverType: ServerType | null = null
        for (const category of Object.values(typesData.types)) {
          if (category[type]) {
            serverType = category[type]
            break
          }
        }
        setTypeInfo(serverType)
      } catch (error) {
        console.error('Failed to fetch build/type info:', error)
      } finally {
        setLoading(false)
      }
    }

    if (type && version && buildId) {
      fetchBuildAndTypeInfo()
    }
  }, [type, version, buildId])

  if (loading) {
    return <JarHeaderSkeleton />
  }

  const fileSize = buildInfo?.jarSize || buildInfo?.zipSize
  const downloadType = buildInfo?.jarUrl
    ? 'JAR size'
    : buildInfo?.zipUrl
    ? 'ZIP size'
    : 'Unknown'

  return (
    <div className="border rounded-lg p-4 bg-card">
      <div className="flex items-start gap-4">
        {/* Server icon */}
        <div className="w-16 h-16 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
          {typeInfo?.icon ? (
            <img
              src={typeInfo.icon}
              alt={jarName}
              className="w-full h-full object-contain"
              onError={(e) => {
                // Fallback to placeholder if image fails to load
                const target = e.target as HTMLImageElement
                target.style.display = 'none'
                const parent = target.parentElement
                if (parent) {
                  parent.innerHTML = `
                    <div class="w-16 h-16 bg-primary/10 rounded-lg flex items-center justify-center">
                      <span class="text-2xl font-bold text-primary">${jarName
                        .charAt(0)
                        .toUpperCase()}</span>
                    </div>
                  `
                }
              }}
            />
          ) : (
            <div className="w-16 h-16 bg-primary/10 rounded-lg flex items-center justify-center">
              <span className="text-2xl font-bold text-primary">
                {jarName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h2 className="text-2xl font-bold">{jarName}</h2>
            <Badge variant="secondary" className="text-xs">
              {type}
            </Badge>
            {buildInfo?.experimental && (
              <Badge variant="destructive" className="text-xs">
                Experimental
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
            <span>Version: {version}</span>
            {buildInfo?.projectVersionId && (
              <span>Project: {buildInfo.projectVersionId}</span>
            )}
            {buildInfo?.name &&
              buildInfo.name !== buildInfo.projectVersionId && (
                <span>Build: {buildInfo.name}</span>
              )}
            <span>Build ID: #{buildId}</span>
            {fileSize && (
              <span>
                {downloadType}: {formatFileSize(fileSize)}
              </span>
            )}
          </div>

          <p className="text-sm text-muted-foreground">
            {typeInfo?.description ||
              `Installing ${jarName} server jar from MCJars`}
          </p>
        </div>
      </div>
    </div>
  )
}

// Loading skeleton for the header
export function JarHeaderSkeleton() {
  return (
    <div className="border rounded-lg p-6 bg-card">
      <div className="flex items-start gap-4">
        <Skeleton className="w-16 h-16 rounded-lg" />
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-6 w-16" />
          </div>
          <div className="flex gap-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
    </div>
  )
}
