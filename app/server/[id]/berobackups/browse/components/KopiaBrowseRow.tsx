'use client'

import Link from 'next/link'
import { useServerStore } from '@/stores/serverStore'
import { useEffectiveBeroRegion } from '@/stores/beroRegionStore'
import { KopiaBrowseEntry, getDownloadUrl } from '@/api/kopia'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Folder,
  File,
  FileText,
  FileImage,
  FileVideo,
  FileAudio,
  FileArchive,
  FileCode,
  Download,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatBytes, formatDate } from '../../components/utils'

interface KopiaBrowseRowProps {
  entry: KopiaBrowseEntry
  snapshotId: string
  currentPath: string
  onRestore?: (objectId: string) => void
}

// Get icon based on file type/extension
function getFileIcon(name: string, type: 'file' | 'directory') {
  if (type === 'directory') {
    return <Folder className="h-5 w-5 text-blue-500" />
  }

  const ext = name.split('.').pop()?.toLowerCase() || ''

  // Images
  if (
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'ico', 'bmp'].includes(ext)
  ) {
    return <FileImage className="h-5 w-5 text-green-500" />
  }

  // Videos
  if (['mp4', 'mkv', 'avi', 'mov', 'wmv', 'webm'].includes(ext)) {
    return <FileVideo className="h-5 w-5 text-purple-500" />
  }

  // Audio
  if (['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'].includes(ext)) {
    return <FileAudio className="h-5 w-5 text-pink-500" />
  }

  // Archives
  if (['zip', 'tar', 'gz', 'rar', '7z', 'bz2', 'xz'].includes(ext)) {
    return <FileArchive className="h-5 w-5 text-yellow-600" />
  }

  // Code/Config
  if (
    [
      'js',
      'ts',
      'jsx',
      'tsx',
      'py',
      'java',
      'cpp',
      'c',
      'h',
      'rs',
      'go',
      'rb',
      'php',
      'sh',
      'bash',
      'json',
      'xml',
      'yaml',
      'yml',
      'toml',
      'ini',
      'cfg',
      'conf',
      'properties',
    ].includes(ext)
  ) {
    return <FileCode className="h-5 w-5 text-orange-500" />
  }

  // Text/Documents
  if (['txt', 'md', 'log', 'csv', 'pdf', 'doc', 'docx'].includes(ext)) {
    return <FileText className="h-5 w-5 text-gray-500" />
  }

  return <File className="h-5 w-5 text-gray-400" />
}

export function KopiaBrowseRow({
  entry,
  snapshotId,
  currentPath,
  onRestore,
}: KopiaBrowseRowProps) {
  const { server } = useServerStore()
  // Subscribe to the active download region so the anchor `href` below
  // re-renders whenever the user (or the auto-pick) changes regions.
  const effectiveRegion = useEffectiveBeroRegion()

  const isDirectory = entry.type === 'directory'
  const serverId = server?.id

  // Build the navigation URL for directories
  const getDirectoryUrl = () => {
    const newPath = currentPath ? `${currentPath}/${entry.name}` : entry.name
    return `/server/${serverId}/berobackups/browse?snapshot=${snapshotId}&object_id=${
      entry.object_id
    }&path=${encodeURIComponent(newPath)}`
  }

  // Build the download URL ahead of time so the menu item is a real anchor
  // and users can right-click → "Copy link address".
  const downloadFilename = isDirectory ? `${entry.name}.tar` : entry.name
  const downloadUrl = server?.uuid
    ? getDownloadUrl(
        server.uuid,
        snapshotId,
        entry.object_id,
        downloadFilename,
        effectiveRegion.url
      )
    : '#'

  const handleRestore = () => {
    onRestore?.(entry.object_id)
  }

  return (
    <div className="flex items-center border-b hover:bg-muted/50 transition-colors group">
      {/* Name Column (flex-1) */}
      <div className="flex-1 flex items-center gap-3 px-4 py-2 min-w-0">
        {/* Icon */}
        {getFileIcon(entry.name, entry.type)}

        {/* Name & Details */}
        <div className="flex-1 min-w-0">
          {isDirectory ? (
            <Link
              href={getDirectoryUrl()}
              className="font-medium text-sm hover:text-primary hover:underline truncate block"
              title={entry.name}
            >
              {entry.name}
            </Link>
          ) : (
            <span
              className="font-medium text-sm truncate block"
              title={entry.name}
            >
              {entry.name}
            </span>
          )}

          {/* Mobile summary */}
          <span className="text-xs text-muted-foreground sm:hidden">
            {isDirectory && entry.summary
              ? `${entry.summary.files} files • ${formatBytes(
                  entry.summary.size
                )}`
              : entry.size !== undefined
              ? formatBytes(entry.size)
              : ''}
          </span>
        </div>
      </div>

      {/* Size Column */}
      <div className="w-24 text-right text-sm text-muted-foreground px-2 hidden sm:block shrink-0">
        {isDirectory
          ? entry.summary
            ? formatBytes(entry.summary.size)
            : '-'
          : entry.size !== undefined
          ? formatBytes(entry.size)
          : '-'}
      </div>

      {/* Modified Column */}
      <div className="w-48 text-right text-sm text-muted-foreground px-2 hidden md:block shrink-0">
        {formatDate(entry.modified)}
      </div>

      {/* Files Column - always render for alignment, show "-" for files */}
      <div className="w-28 text-right text-xs text-muted-foreground px-2 hidden lg:block shrink-0">
        {isDirectory && entry.summary ? `${entry.summary.files} files` : '-'}
      </div>

      {/* Actions Column */}
      <div className="w-10 px-2 shrink-0">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild disabled={!server?.uuid}>
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => toast.success('Download started')}
              >
                <Download className="h-4 w-4 mr-2" />
                Download {isDirectory ? 'Folder' : 'File'}
              </a>
            </DropdownMenuItem>
            {onRestore && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleRestore}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Restore {isDirectory ? 'Folder' : 'File'}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
