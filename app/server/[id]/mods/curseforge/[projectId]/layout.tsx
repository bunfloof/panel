/* eslint-disable @next/next/no-img-element */
'use client'

import { useParams, usePathname } from 'next/navigation'
import useSWR from 'swr'
import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft, Info, Loader2, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { getMod } from '@/api/v1/curseforge'
import AboutProjectCard from '../components/AboutProjectCard'

export default function ModProjectLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const params = useParams()
  const pathname = usePathname()
  const serverId = params?.id as string
  const projectId = parseInt(params?.projectId as string)
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false)

  // Fetch mod details
  const {
    data: modData,
    error: modError,
    isLoading: modLoading,
  } = useSWR(
    projectId ? ['mod-details', projectId] : null,
    () => getMod(projectId),
    { revalidateOnFocus: false }
  )

  const mod = modData?.data

  // Show loading state
  if (modLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading mod details...</p>
        </div>
      </div>
    )
  }

  // Show error state
  if (modError || !mod) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Mod Not Found</h1>
          <p className="text-muted-foreground mb-4">
            The mod you’re looking for doesn’t exist or has been removed.
          </p>
          <Button asChild>
            <Link href={`/server/${serverId}/mods/curseforge`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Mods
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  // Get unique game versions and mod loaders
  const gameVersions = Array.from<string>(
    new Set<string>(
      mod?.latestFilesIndexes?.map(
        (file: { gameVersion: string }) => file.gameVersion
      ) || []
    )
  ).slice(0, 10)

  const getModLoaderName = (modLoader: number): string => {
    const loaderMap: Record<number, string> = {
      0: 'Any',
      1: 'Forge',
      2: 'Cauldron',
      3: 'LiteLoader',
      4: 'Fabric',
      5: 'Quilt',
      6: 'NeoForge',
    }
    return loaderMap[modLoader] || 'Unknown'
  }

  const modLoaders = Array.from<string>(
    new Set<string>(
      (mod?.latestFilesIndexes || []).map((file: { modLoader: number }) =>
        getModLoaderName(file.modLoader)
      )
    )
  ).filter((loader) => loader !== 'Unknown')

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
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-6">
          {/* Back button */}
          <Button variant="ghost" size="sm" asChild className="mb-4">
            <Link href={`/server/${serverId}/mods/curseforge`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Mods
            </Link>
          </Button>

          {/* Mod header */}
          <div className="flex items-start gap-6">
            {/* Mod logo */}
            <div className="flex-shrink-0">
              <img
                src={
                  mod.logo?.thumbnailUrl ||
                  mod.logo?.url ||
                  '/images/mod-placeholder.png'
                }
                alt={`${mod.name} logo`}
                className="w-32 h-32 rounded-lg object-cover bg-muted"
                onError={(e) => {
                  // Fallback to a simple colored background if image fails to load
                  const target = e.target as HTMLImageElement
                  target.style.display = 'none'
                  target.parentElement!.innerHTML = `
                    <div class="w-32 h-32 rounded-lg bg-muted flex items-center justify-center">
                      <span class="text-4xl font-bold text-muted-foreground">
                        ${mod.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  `
                }}
              />
            </div>

            {/* Mod info */}
            <div className="flex-1 min-w-0">
              <h1 className="text-3xl font-bold mb-2">{mod.name}</h1>
              <ul className="flex flex-wrap items-center gap-2 text-md text-muted-foreground mb-4">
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
              <p className="text-muted-foreground text-sm">{mod.summary}</p>
            </div>

            {/* Action buttons */}
            <div className="flex-shrink-0 flex gap-2">
              {/* Mobile About Project Button */}
              <Dialog open={aboutDialogOpen} onOpenChange={setAboutDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="lg" className="lg:hidden">
                    <Info className="h-4 w-4 mr-2" />
                    About
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>About Project</DialogTitle>
                  </DialogHeader>
                  <AboutProjectCard
                    mod={mod}
                    gameVersions={gameVersions}
                    modLoaders={modLoaders}
                  />
                </DialogContent>
              </Dialog>

              {/* Visit button */}
              <Button size="lg" asChild>
                <a
                  href={mod.links.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit
                  <ExternalLink className="h-4 w-4 ml-2" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b">
        <div className="container mx-auto px-4">
          <nav className="flex space-x-8">
            <Link
              href={`/server/${serverId}/mods/curseforge/${projectId}`}
              className={`border-b-2 py-4 text-sm font-medium transition-colors ${
                pathname === `/server/${serverId}/mods/curseforge/${projectId}`
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              }`}
            >
              Description
            </Link>
            <Link
              href={`/server/${serverId}/mods/curseforge/${projectId}/files`}
              className={`border-b-2 py-4 text-sm font-medium transition-colors ${
                pathname?.startsWith(
                  `/server/${serverId}/mods/curseforge/${projectId}/files`
                )
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              }`}
            >
              Files
            </Link>
            <Link
              href={`/server/${serverId}/mods/curseforge/${projectId}/gallery`}
              className={`border-b-2 py-4 text-sm font-medium transition-colors ${
                pathname?.startsWith(
                  `/server/${serverId}/mods/curseforge/${projectId}/gallery`
                )
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Gallery ({mod.screenshots.length})
            </Link>
            {mod?.links?.sourceUrl && (
              <a
                href={mod.links.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-b-2 border-transparent hover:border-border text-muted-foreground hover:text-foreground py-4 text-sm font-medium transition-colors inline-flex items-center"
              >
                Source
                <ExternalLink className="h-4 w-4 ml-2" />
              </a>
            )}
            {mod?.links?.issuesUrl && (
              <a
                href={mod.links.issuesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-b-2 border-transparent hover:border-border text-muted-foreground hover:text-foreground py-4 text-sm font-medium transition-colors inline-flex items-center"
              >
                Issues
                <ExternalLink className="h-4 w-4 ml-2" />
              </a>
            )}
          </nav>
        </div>
      </div>

      {/* Main content with sidebar */}
      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Main content area */}
          <div className="flex-1">{children}</div>

          {/* Desktop Sidebar - Hidden on mobile */}
          <div className="hidden lg:block w-80 flex-shrink-0">
            <AboutProjectCard
              mod={mod}
              gameVersions={gameVersions}
              modLoaders={modLoaders}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
