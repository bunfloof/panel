/* eslint-disable @next/next/no-img-element */
'use client'

import { Loader2, ExternalLink, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import useSWR from 'swr'
import { getMod } from '@/api/v1/curseforge'

interface ModpackHeaderProps {
  projectId: number
}

export function ModpackHeader({ projectId }: ModpackHeaderProps) {
  // Fetch mod details
  const {
    data: modData,
    error: modError,
    isLoading: modLoading,
  } = useSWR(
    projectId ? ['mod-details', projectId] : null,
    () => getMod(projectId),
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false, // Don't retry on error to avoid spam
    }
  )

  const mod = modData?.data

  // Show loading state
  if (modLoading) {
    return (
      <div className="flex items-center gap-2 p-4 border rounded-lg bg-muted/50">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm text-muted-foreground">
          Loading modpack details...
        </span>
      </div>
    )
  }

  // Show error state
  if (modError || !mod) {
    return (
      <div className="p-4 border rounded-lg bg-destructive/10 border-destructive/20">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <p className="text-sm text-destructive font-medium">
            Modpack not found
          </p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Project ID {projectId} does not exist or is not accessible. Please
          check the Project ID.
        </p>
      </div>
    )
  }

  // Format numbers for display
  const formatNumber = (num: number): string => {
    return num.toLocaleString()
  }

  // Get category type name from website URL
  const getCategoryTypeFromUrl = (websiteUrl: string): string => {
    try {
      const url = new URL(websiteUrl)
      const pathParts = url.pathname.split('/')
      const minecraftIndex = pathParts.indexOf('minecraft')

      if (minecraftIndex !== -1 && pathParts[minecraftIndex + 1]) {
        const categorySlug = pathParts[minecraftIndex + 1]

        const classMap: Record<string, string> = {
          shaders: 'Shaders',
          'mc-mods': 'Mods',
          modpacks: 'Modpacks',
          customization: 'Customization',
          'mc-addons': 'Addons',
          'data-packs': 'Data Packs',
          'bukkit-plugins': 'Bukkit Plugins',
          worlds: 'Worlds',
          'texture-packs': 'Resource Packs',
        }

        return classMap[categorySlug] || categorySlug
      }
    } catch (error) {
      console.error('Error parsing website URL:', error)
    }

    return 'Unknown'
  }

  const categoryTypeName = getCategoryTypeFromUrl(mod.links.websiteUrl)

  return (
    <div className="border rounded-lg p-4 bg-background">
      <div className="flex items-start gap-4">
        {/* Mod logo */}
        <div className="flex-shrink-0">
          <img
            src={
              mod.logo?.thumbnailUrl || mod.logo?.url || '/placeholder-mod.png'
            }
            alt={`${mod.name} logo`}
            className="w-16 h-16 rounded-lg object-cover"
            onError={(e) => {
              // Fallback to a placeholder if image fails to load
              const target = e.target as HTMLImageElement
              target.src = '/placeholder-mod.png'
            }}
          />
        </div>

        {/* Mod info */}
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-bold mb-1">{mod.name}</h2>
          <ul className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mb-2">
            <li className="flex items-center">
              <span className="mr-1">by</span>
              {mod.authors.map(
                (
                  author: { id: number; name: string; url: string },
                  index: number
                ) => (
                  <span key={author.id}>
                    <a
                      href={author.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground hover:underline font-medium"
                    >
                      {author.name}
                    </a>
                    {index < mod.authors.length - 1 && ', '}
                  </span>
                )
              )}
            </li>
            <li className="text-muted-foreground/50">|</li>
            <li>
              <span className="bg-secondary/50 px-2 py-1 rounded-md text-xs font-medium">
                {categoryTypeName}
              </span>
            </li>
            <li className="text-muted-foreground/50">|</li>
            <li className="font-medium">
              {formatNumber(mod.downloadCount)} downloads
            </li>
          </ul>
          <p className="text-muted-foreground text-sm line-clamp-2">
            {mod.summary}
          </p>
        </div>

        {/* Action button */}
        <div className="flex-shrink-0">
          <Button size="sm" variant="outline" asChild>
            <a
              href={mod.links.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit
              <ExternalLink className="h-3 w-3 ml-2" />
            </a>
          </Button>
        </div>
      </div>
    </div>
  )
}
