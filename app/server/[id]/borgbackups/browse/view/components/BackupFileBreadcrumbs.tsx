'use client'

import { useServerStore } from '@/stores/serverStore'
import Link from 'next/link'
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
  backupName: string
  filePath: string
}

export default function BackupFileBreadcrumbs({ backupName, filePath }: Props) {
  const { server } = useServerStore()
  const serverId = server?.id as string

  // Get directory path and filename
  const pathParts = filePath.split('/')
  const fileName = pathParts.pop() || 'unknown'
  const directoryPath = pathParts.join('/')

  // Generate breadcrumb segments from the directory path
  const getBreadcrumbs = () => {
    if (!directoryPath) return []

    return directoryPath
      .split('/')
      .filter((dir) => !!dir)
      .map((dir, index, dirs) => {
        // Build up the path for this segment based on all previous segments
        const segmentPath = dirs.slice(0, index + 1).join('/')

        return {
          name: dir,
          path: segmentPath,
        }
      })
  }

  const breadcrumbs = getBreadcrumbs()

  // Format backup name for display (remove server UUID prefix)
  const displayBackupName = backupName.split('::')[1] || backupName

  return (
    <div className="flex flex-grow-0 items-center text-sm overflow-x-auto">
      <Breadcrumb>
        <BreadcrumbList className="gap-0.5 sm:gap-0.5 text-sm">
          <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
            <BreadcrumbLink asChild>
              <Link href={`/server/${serverId}/borgbackups`}>backups</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="[&>svg]:size-3" />
          <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
            <BreadcrumbLink asChild>
              <Link
                href={`/server/${serverId}/borgbackups/browse?backup=${encodeURIComponent(
                  backupName
                )}`}
              >
                {displayBackupName}
              </Link>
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
                    href={`/server/${serverId}/borgbackups/browse?backup=${encodeURIComponent(
                      backupName
                    )}&path=${encodeURIComponent(crumb.path)}`}
                  >
                    {crumb.name}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            </React.Fragment>
          ))}

          {/* Add filename at the end */}
          <React.Fragment key="filename">
            <BreadcrumbSeparator className="[&>svg]:size-3" />
            <BreadcrumbItem className="gap-0.5 sm:gap-0.5">
              <BreadcrumbPage>{fileName}</BreadcrumbPage>
            </BreadcrumbItem>
          </React.Fragment>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}
