'use client'

import React from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import type { ModLoaderType } from '@/api/v1/curseforge'

interface FilesFiltersProps {
  gameVersions: string[]
  modLoaders: string[]
  selectedGameVersion: string
  selectedModLoader: string
  onGameVersionChange: (version: string) => void
  onModLoaderChange: (loader: string) => void
}

export default function FilesFilters({
  gameVersions,
  modLoaders,
  selectedGameVersion,
  selectedModLoader,
  onGameVersionChange,
  onModLoaderChange,
}: FilesFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row gap-4 p-4 bg-muted/30 border-b">
      {/* Game Version Filter */}
      <div className="flex-1">
        <Label
          htmlFor="game-version"
          className="text-xs font-medium text-muted-foreground mb-1 block"
        >
          Game Version
        </Label>
        <Select value={selectedGameVersion} onValueChange={onGameVersionChange}>
          <SelectTrigger id="game-version">
            <SelectValue placeholder="All Game Versions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Game Versions</SelectItem>
            {gameVersions.map((version) => (
              <SelectItem key={version} value={version}>
                {version}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Mod Loader Filter */}
      <div className="flex-1">
        <Label
          htmlFor="mod-loader"
          className="text-xs font-medium text-muted-foreground mb-1 block"
        >
          Mod Loader
        </Label>
        <Select value={selectedModLoader} onValueChange={onModLoaderChange}>
          <SelectTrigger id="mod-loader">
            <SelectValue placeholder="All Mod Loaders" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Mod Loaders</SelectItem>
            {modLoaders.map((loader) => (
              <SelectItem key={loader} value={loader}>
                {loader}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
