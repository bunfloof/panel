'use client'

import { Download, RefreshCw, CheckCircle, Circle } from 'lucide-react'

interface ModpackModeProps {
  mode: 'install' | 'update' | null
  onModeChange: (mode: 'install' | 'update') => void
  disabled?: boolean
}

export function ModpackMode({
  mode,
  onModeChange,
  disabled,
}: ModpackModeProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-medium">Installation Mode</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Install New Modpack */}
        <div
          className={`cursor-pointer border-2 rounded-lg p-4 transition-all ${
            mode === 'install'
              ? 'border-blue-500 bg-blue-500/10 dark:bg-blue-500/20'
              : 'border-border hover:border-muted-foreground bg-background'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          onClick={() => !disabled && onModeChange('install')}
        >
          <div className="flex items-center space-x-3">
            <div className="mt-0.5">
              {mode === 'install' ? (
                <CheckCircle className="h-5 w-5 text-blue-500" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div
              className={`p-2 rounded-full ${
                mode === 'install' ? 'bg-blue-500/20' : 'bg-muted'
              }`}
            >
              <Download
                className={`h-5 w-5 ${
                  mode === 'install'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-muted-foreground'
                }`}
              />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-base">
                Installing a new modpack
              </h3>
              <p className="text-sm text-muted-foreground">
                Fresh installation - removes all existing files
              </p>
            </div>
          </div>
        </div>

        {/* Update Existing Modpack */}
        <div
          className={`cursor-pointer border-2 rounded-lg p-4 transition-all ${
            mode === 'update'
              ? 'border-green-500 bg-green-500/10 dark:bg-green-500/20'
              : 'border-border hover:border-muted-foreground bg-background'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          onClick={() => !disabled && onModeChange('update')}
        >
          <div className="flex items-center space-x-3">
            <div className="mt-0.5">
              {mode === 'update' ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div
              className={`p-2 rounded-full ${
                mode === 'update' ? 'bg-green-500/20' : 'bg-muted'
              }`}
            >
              <RefreshCw
                className={`h-5 w-5 ${
                  mode === 'update'
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-muted-foreground'
                }`}
              />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-base">Updating modpack</h3>
              <p className="text-sm text-muted-foreground">
                Update existing installation - preserves selected files
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
