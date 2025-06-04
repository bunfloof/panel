import React from 'react'
import type { ModFile } from '@/api/v1/curseforge'
import FilesTable from './FilesTable'

interface AdditionalFilesProps {
  files: ModFile[]
  currentFileId: number
  isLoading: boolean
  error?: any
}

export default function AdditionalFiles({
  files,
  currentFileId,
  isLoading,
  error,
}: AdditionalFilesProps) {
  if (error) {
    return (
      <div className="border rounded-lg p-8 bg-card">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">Unable to Load Files</h3>
          <p className="text-muted-foreground">
            Failed to load additional files: {error.message}
          </p>
        </div>
      </div>
    )
  }

  if (!isLoading && files.length === 0) {
    return (
      <div className="border rounded-lg p-8 bg-card">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">No Additional Files</h3>
          <p className="text-muted-foreground">
            This is the only file available for this mod.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="border rounded-lg bg-card overflow-hidden">
      <div className="p-6 border-b">
        <h3 className="text-lg font-semibold">
          Additional Files
          {!isLoading && files.length > 0 && (
            <span className="text-sm font-normal text-muted-foreground ml-2">
              ({files.length} files)
            </span>
          )}
        </h3>
      </div>

      <div className="p-0">
        <FilesTable files={files} isLoading={isLoading} />
      </div>
    </div>
  )
}
