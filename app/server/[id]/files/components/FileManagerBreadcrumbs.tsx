'use client'

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useFilesStore, encodePathSegments } from '@/stores/filesStore'
import { dirname, basename } from 'path'

interface Props {
  renderLeft?: React.ReactNode
  withinFileEditor?: boolean
  isNewFile?: boolean
}

export default function FileManagerBreadcrumbs({
  renderLeft,
  withinFileEditor = false,
  isNewFile = false,
}: Props) {
  const [fileName, setFileName] = useState<string | null>(null)
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const serverId = params.id

  const { directory } = useFilesStore()

  // For file editor: extract the file name from the URL query parameter
  useEffect(() => {
    if (withinFileEditor && !isNewFile) {
      const path = searchParams.get('dir') || '/'

      // Extract file name from the path
      const name = basename(path)
      setFileName(name)
    } else {
      setFileName(null)
    }
  }, [withinFileEditor, isNewFile, searchParams])

  // Generate breadcrumb segments
  const getBreadcrumbs = () => {
    let path: string

    // If in file editor, use the directory portion of the file path
    if (withinFileEditor && !isNewFile && searchParams.get('dir')) {
      const filePath = searchParams.get('dir') || '/'
      path = dirname(filePath)
      
      // Handle root directory case
      if (path === '/' || path === '.') {
        path = ''
      }
    } else {
      path = directory
    }

    // Split the path into segments for breadcrumbs
    return path
      .split('/')
      .filter((dir) => !!dir)
      .map((dir, index, dirs) => {
        // Build up the path for this segment based on all previous segments
        const segmentPath = `/${dirs.slice(0, index + 1).join('/')}`

        return {
          name: dir,
          path: segmentPath,
        }
      })
  }

  const breadcrumbs = getBreadcrumbs()

  return (
    <div className="flex flex-grow-0 items-center text-sm text-gray-500 overflow-x-auto p-2">
      {renderLeft || <div className="w-12" />}

      <div className="flex flex-wrap items-center">
        <span className="px-1">/</span>
        <span className="px-1 text-gray-700">home</span>
        <span className="px-1">/</span>

        <Link
          href={`/server/${serverId}/files`}
          className="px-1 text-gray-700 hover:text-gray-900 hover:underline"
        >
          container
        </Link>

        {/* Add slashes and directory links */}
        {breadcrumbs.length > 0 && <span className="px-1">/</span>}

        {breadcrumbs.map((crumb, index) => (
          <div key={index} className="flex items-center">
            <Link
              href={`/server/${serverId}/files?dir=${encodePathSegments(
                crumb.path
              )}`}
              className="px-1 text-gray-700 hover:text-gray-900 hover:underline"
            >
              {crumb.name}
            </Link>
            {index < breadcrumbs.length - 1 && <span className="px-1">/</span>}
          </div>
        ))}

        {/* Add filename at the end if we're in the file editor */}
        {fileName && (
          <>
            <span className="px-1">/</span>
            <span className="px-1 text-gray-900 font-medium">{fileName}</span>
          </>
        )}
      </div>
    </div>
  )
}