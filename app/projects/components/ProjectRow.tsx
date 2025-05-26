import React from 'react'
import Link from 'next/link'
import { FolderOpen } from 'lucide-react'

interface Project {
  external_id: string
  serverCount: number
}

interface ProjectRowProps {
  project: Project
  className?: string
}

export default function ProjectRow({
  project,
  className = '',
}: ProjectRowProps) {
  return (
    <Link
      href={`/projects/${project.external_id}`}
      className={`relative grid grid-cols-12 gap-4 rounded-lg border bg-primary-foreground p-4 transition-all ${className} hover:bg-accent`}
    >
      {/* Status indicator bar - using a neutral blue for projects */}
      <div className="absolute right-0 z-20 m-1 h-[calc(100%-0.5rem)] w-2 rounded-full bg-blue-500 opacity-50 transition-all duration-150 hover:opacity-75" />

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
        </div>
      </div>

      {/* Empty space to maintain grid layout similar to ServerRow */}
      <div className="hidden sm:col-span-4 lg:col-span-3 sm:block">
        {/* Empty space for consistent layout */}
      </div>
    </Link>
  )
}
