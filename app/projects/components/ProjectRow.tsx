import React from 'react'
import Link from 'next/link'
import { FolderOpen } from 'lucide-react'

interface Project {
  external_id: string
  serverCount: number
  is_main_suspended: boolean
  is_main_inaccessible: boolean
}

interface ProjectRowProps {
  project: Project
  className?: string
}

export default function ProjectRow({
  project,
  className = '',
}: ProjectRowProps) {
  // Determine status bar color based on suspension status
  const getStatusBarClass = () => {
    return project.is_main_suspended ? 'bg-red-500' : 'bg-blue-500'
  }

  return (
    <Link
      href={`/projects/${project.external_id}`}
      className={`relative grid grid-cols-12 gap-4 rounded-lg border bg-primary-foreground p-4 transition-all ${className} hover:bg-accent`}
    >
      {/* Status indicator bar */}
      <div
        className={`absolute right-0 z-20 m-1 h-[calc(100%-0.5rem)] w-2 rounded-full opacity-50 transition-all duration-150 hover:opacity-75 ${getStatusBarClass()}`}
      />

      {/* Project info */}
      <div className="col-span-12 flex items-center sm:col-span-8 lg:col-span-9">
        <div className="mr-4">
          <FolderOpen size={20} />
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <p className="break-words text-lg">Project {project.external_id}</p>
          <p className="text-sm text-muted-foreground">
            {project.serverCount} server{project.serverCount !== 1 ? 's' : ''}
          </p>
          {project.is_main_suspended && (
            <span className="rounded bg-red-500 px-2 py-1 text-xs text-red-100">
              Suspended
            </span>
          )}
          {project.is_main_inaccessible && (
            <span className="rounded bg-purple-600 px-2 py-1 text-xs text-white">
              🖕
            </span>
          )}
        </div>
      </div>

      {/* Empty space to maintain grid layout similar to ServerRow */}
      <div className="hidden sm:col-span-4 lg:col-span-3 sm:block">
        {/* Empty space for consistent layout */}
      </div>
    </Link>
  )
}
