'use client'

import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import Link from 'next/link'
import { useFilesStore, encodePathSegments } from '@/stores/filesStore'
import { dirname, basename } from 'path'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import React from 'react'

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
  const { server } = useServerStore()
  const searchParams = useSearchParams()
  const serverId = server?.uuid as string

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
    <div className="flex flex-grow-0 items-center text-sm overflow-x-auto">
      {renderLeft || <div className="w-12" />}

      <Breadcrumb>
        <BreadcrumbList className="gap-0.5 sm:gap-0.5 text-sm">
          <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
            <BreadcrumbLink asChild>
              <Link href={`/server/${serverId}/files`}>home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="[&>svg]:size-3" />
          <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
            <BreadcrumbLink asChild>
              <Link href={`/server/${serverId}/files`}>container</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>

          {breadcrumbs.map((crumb, index) => (
            <React.Fragment key={`crumb-${index}`}>
              <BreadcrumbSeparator
                key={`sep-${index}`}
                className="[&>svg]:size-3"
              />
              <BreadcrumbItem
                key={`item-${index}`}
                className="gap-0.5 sm:gap-0.5"
              >
                <BreadcrumbLink asChild>
                  <Link
                    href={`/server/${serverId}/files?dir=${encodePathSegments(
                      crumb.path
                    )}`}
                  >
                    {crumb.name}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            </React.Fragment>
          ))}

          {/* Add filename at the end if we're in the file editor */}
          {fileName && (
            <React.Fragment key="filename">
              <BreadcrumbSeparator className="[&>svg]:size-3" />
              <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
                <BreadcrumbPage>{fileName}</BreadcrumbPage>
              </BreadcrumbItem>
            </React.Fragment>
          )}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}
