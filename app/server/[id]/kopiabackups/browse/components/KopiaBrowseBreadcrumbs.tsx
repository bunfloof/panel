'use client'

import Link from 'next/link'
import { useServerStore } from '@/stores/serverStore'
import { ChevronRight, Home, Archive } from 'lucide-react'

interface BreadcrumbItem {
  name: string
  objectId: string | null
}

interface KopiaBrowseBreadcrumbsProps {
  snapshotId: string
  pathStack: BreadcrumbItem[]
}

export function KopiaBrowseBreadcrumbs({
  snapshotId,
  pathStack,
}: KopiaBrowseBreadcrumbsProps) {
  const { server } = useServerStore()
  const serverId = server?.id

  // Build URL for a specific breadcrumb level
  const buildUrl = (index: number) => {
    if (index < 0) {
      // Root level
      return `/server/${serverId}/kopiabackups/browse?snapshot=${snapshotId}`
    }

    const item = pathStack[index]
    if (!item.objectId) {
      return `/server/${serverId}/kopiabackups/browse?snapshot=${snapshotId}`
    }

    // Build path string from stack up to this index
    const pathNames = pathStack
      .slice(0, index + 1)
      .map((p) => p.name)
      .join('/')
    return `/server/${serverId}/kopiabackups/browse?snapshot=${snapshotId}&object_id=${
      item.objectId
    }&path=${encodeURIComponent(pathNames)}`
  }

  return (
    <nav className="flex items-center gap-1 text-sm flex-wrap">
      {/* Back to backups link */}
      <Link
        href={`/server/${serverId}/kopiabackups`}
        className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
      >
        <Archive className="h-4 w-4" />
        <span className="hidden sm:inline">Backups</span>
      </Link>

      <ChevronRight className="h-4 w-4 text-muted-foreground" />

      {/* Root of snapshot */}
      <Link
        href={buildUrl(-1)}
        className={`flex items-center gap-1 transition-colors ${
          pathStack.length === 0
            ? 'text-foreground font-medium'
            : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Home className="h-4 w-4" />
        <span className="hidden sm:inline">Root</span>
      </Link>

      {/* Path breadcrumbs */}
      {pathStack.map((item, index) => (
        <div key={index} className="flex items-center gap-1">
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
          {index === pathStack.length - 1 ? (
            <span
              className="font-medium truncate max-w-[150px]"
              title={item.name}
            >
              {item.name}
            </span>
          ) : (
            <Link
              href={buildUrl(index)}
              className="text-muted-foreground hover:text-foreground transition-colors truncate max-w-[150px]"
              title={item.name}
            >
              {item.name}
            </Link>
          )}
        </div>
      ))}
    </nav>
  )
}
