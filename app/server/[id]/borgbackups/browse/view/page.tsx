'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { downloadBackupForViewing, generateSignedUrl } from '@/api/borg'
import useSWR from 'swr'
import Link from 'next/link'
import { ArrowLeft, Download, Eye, File } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { toast } from 'sonner'
import BackupFileBreadcrumbs from './components/BackupFileBreadcrumbs'
import BackupFileViewer from './components/BackupFileViewer'

// Fetcher function for SWR
const fileContentFetcher = async (key: string) => {
  const { serverUuid, backupName, filePath, token } = JSON.parse(key)
  return await downloadBackupForViewing(serverUuid, backupName, filePath, token)
}

export default function BackupFileViewPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const searchParams = useSearchParams()
  const serverUuid = server?.uuid as string
  const serverId = server?.id as string

  const [isDownloading, setIsDownloading] = useState(false)

  // Get backup name and file path from URL params
  const backupName = searchParams?.get('backup')
  const filePath = searchParams?.get('file')

  // Get file name from path
  const fileName = filePath ? filePath.split('/').pop() || 'Unknown' : 'Unknown'

  // Use SWR for file content caching
  const {
    data: fileContent,
    isLoading,
    error: swrError,
  } = useSWR(
    backupName &&
      filePath &&
      user?.token &&
      user.token.trim() !== '' &&
      serverId
      ? JSON.stringify({ serverUuid, backupName, filePath, token: user.token })
      : null,
    fileContentFetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 300000, // Cache for 5 minutes
    }
  )

  const error = swrError?.message || null

  // Handle downloading the file
  const handleDownload = async () => {
    if (
      !user?.token ||
      !serverUuid ||
      !backupName ||
      !filePath ||
      isDownloading
    )
      return

    setIsDownloading(true)
    try {
      toast.info('Generating download link...')

      const signedUrlResponse = await generateSignedUrl(
        serverUuid,
        backupName,
        user.token,
        { paths: [filePath], expiresInHours: 24 }
      )

      if (!signedUrlResponse.success || !signedUrlResponse.data) {
        throw new Error(
          signedUrlResponse.error || 'Failed to generate download link'
        )
      }

      // Direct browser download
      window.location.href = signedUrlResponse.data.download_url
      toast.success('Download started')
    } catch (error: unknown) {
      console.error('Error downloading file:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to download file'
      toast.error(errorMessage)
    } finally {
      setIsDownloading(false)
    }
  }

  if (!backupName || !filePath) {
    return (
      <div className="container mx-auto py-6">
        <div className="p-6 rounded bg-yellow-50 border border-yellow-300 text-yellow-700">
          <h3 className="text-lg font-medium mb-2">Invalid file request</h3>
          <p>Missing backup name or file path parameters.</p>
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
          <h3 className="text-lg font-medium mb-2">Error loading file</h3>
          <p>{error}</p>
          <div className="flex gap-2 mt-4">
            <Link
              href={`/server/${serverId}/borgbackups/browse?backup=${encodeURIComponent(
                backupName
              )}&path=${encodeURIComponent(
                filePath.split('/').slice(0, -1).join('/')
              )}`}
            >
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Directory
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6">
      {/* Header */}
      <div className="flex flex-wrap-reverse md:flex-nowrap mb-4 md:mb-0 justify-between">
        <BackupFileBreadcrumbs backupName={backupName} filePath={filePath} />

        <div className="flex gap-2 mt-4 md:mt-0">
          <Link
            href={`/server/${serverId}/borgbackups/browse?backup=${encodeURIComponent(
              backupName
            )}&path=${encodeURIComponent(
              filePath.split('/').slice(0, -1).join('/')
            )}`}
          >
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Directory
            </Button>
          </Link>
          <Button
            onClick={handleDownload}
            variant="default"
            disabled={isDownloading}
          >
            <Download className="h-4 w-4 mr-2" />
            {isDownloading ? 'Preparing...' : 'Download'}
          </Button>
        </div>
      </div>

      {/* File Info */}
      <div className="mb-4 p-3 bg-muted/30 rounded-md flex items-center gap-2 text-sm text-muted-foreground">
        <File className="h-4 w-4" />
        <span>Viewing: {fileName}</span>
        <span>•</span>
        <span className="flex items-center gap-1">
          <Eye className="h-3 w-3" />
          Read-only
        </span>
      </div>

      {/* File Content */}
      <div className="border rounded-md overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Spinner size="lg" />
          </div>
        ) : (
          <BackupFileViewer content={fileContent || ''} fileName={fileName} />
        )}
      </div>
    </div>
  )
}
