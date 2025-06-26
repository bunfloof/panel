/* eslint-disable @next/next/no-img-element */
'use client'

import { useParams, usePathname } from 'next/navigation'
import useSWR from 'swr'
import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft,
  Info,
  Loader2,
  ExternalLink,
  Archive,
  Download,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { getTypes } from '@/api/v1/mcjars'
import type { ServerType } from '@/api/v1/mcjars'

// About card component for the sidebar
function AboutServerCard({ serverType }: { serverType: ServerType }) {
  const formatNumber = (num: number): string => {
    return num.toLocaleString()
  }

  return (
    <div className="bg-card border rounded-lg p-6 space-y-4">
      <h3 className="font-semibold">About</h3>

      <div className="space-y-3">
        <div>
          <h4 className="text-sm font-medium mb-1">Description</h4>
          <p className="text-sm text-muted-foreground">
            {serverType.description}
          </p>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-1">Statistics</h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Builds:</span>
              <span>{formatNumber(serverType.builds)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">MC Versions:</span>
              <span>{formatNumber(serverType.versions.minecraft)}</span>
            </div>
            {serverType.versions.project > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Project Versions:</span>
                <span>{formatNumber(serverType.versions.project)}</span>
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="text-sm font-medium mb-2">Categories</h4>
          <div className="flex flex-wrap gap-1">
            {serverType.categories.map((category) => (
              <Badge key={category} variant="secondary" className="text-xs">
                {category}
              </Badge>
            ))}
          </div>
        </div>

        {serverType.compatibility.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-2">Compatibility</h4>
            <div className="flex flex-wrap gap-1">
              {serverType.compatibility.map((compat) => (
                <Badge
                  key={compat}
                  variant="outline"
                  className="text-xs capitalize"
                >
                  {compat}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function JarTypeLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const params = useParams()
  const pathname = usePathname()
  const serverId = params?.id as string
  const type = params?.type as string
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false)

  // Fetch server types to get details about this specific type
  const {
    data: typesData,
    error: typesError,
    isLoading: typesLoading,
  } = useSWR('mcjars-types', getTypes, { revalidateOnFocus: false })

  // Find the specific server type
  const serverType = typesData?.types
    ? (() => {
        for (const category of Object.values(typesData.types)) {
          if (category[type]) {
            return category[type]
          }
        }
        return null
      })()
    : null

  const serverCategory = typesData?.types
    ? (() => {
        for (const [categoryName, category] of Object.entries(
          typesData.types
        )) {
          if (category[type]) {
            return categoryName
          }
        }
        return null
      })()
    : null

  // Show loading state
  if (typesLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading server details...</p>
        </div>
      </div>
    )
  }

  // Show error state
  if (typesError || !serverType) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Server Type Not Found</h1>
          <p className="text-muted-foreground mb-4">
            The server type you’re looking for doesn’t exist or has been
            removed.
          </p>
          <Button asChild>
            <Link href={`/server/${serverId}/jars`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Server Jars
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const formatNumber = (num: number): string => {
    return num.toLocaleString()
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b">
        <div className="container mx-auto px-4 py-6">
          {/* Back button */}
          <Button variant="ghost" size="sm" asChild className="mb-4">
            <Link href={`/server/${serverId}/jars`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Server Jars
            </Link>
          </Button>

          {/* Server type header */}
          <div className="flex items-start gap-6">
            {/* Server logo */}
            <div className="flex-shrink-0">
              <img
                src={serverType.icon}
                alt={`${serverType.name} logo`}
                className="w-32 h-32 rounded-lg object-cover bg-muted"
                onError={(e) => {
                  // Fallback to a simple colored background if image fails to load
                  const target = e.target as HTMLImageElement
                  target.style.display = 'none'
                  target.parentElement!.innerHTML = `
                    <div class="w-32 h-32 rounded-lg flex items-center justify-center" style="background-color: ${
                      serverType.color
                    }">
                      <span class="text-4xl font-bold text-white">
                        ${serverType.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  `
                }}
              />
            </div>

            {/* Server info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <h1 className="text-3xl font-bold">{serverType.name}</h1>
                {serverType.experimental && (
                  <Badge variant="destructive">Experimental</Badge>
                )}
                {serverType.deprecated && (
                  <Badge variant="outline">Deprecated</Badge>
                )}
              </div>
              <ul className="flex flex-wrap items-center gap-2 text-md text-muted-foreground mb-4">
                <li>
                  <span className="bg-secondary/50 px-2 py-1 rounded-md text-xs font-medium">
                    {serverCategory}
                  </span>
                </li>
                <li className="text-muted-foreground/50">|</li>
                <li className="font-medium flex items-center gap-1">
                  <Archive className="h-4 w-4" />
                  {formatNumber(serverType.builds)} builds
                </li>
                <li className="text-muted-foreground/50">|</li>
                <li className="font-medium flex items-center gap-1">
                  <Download className="h-4 w-4" />
                  {formatNumber(serverType.versions.minecraft)} MC versions
                </li>
              </ul>
              <p className="text-muted-foreground text-sm">
                {serverType.description}
              </p>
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
                    <DialogTitle>About {serverType.name}</DialogTitle>
                  </DialogHeader>
                  <AboutServerCard serverType={serverType} />
                </DialogContent>
              </Dialog>

              {/* Visit button */}
              <Button size="lg" asChild>
                <a
                  href={serverType.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit Homepage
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
              href={`/server/${serverId}/jars/${type}`}
              className={`border-b-2 py-4 text-sm font-medium transition-colors ${
                pathname === `/server/${serverId}/jars/${type}` ||
                pathname?.startsWith(`/server/${serverId}/jars/${type}/`)
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              }`}
            >
              Builds
            </Link>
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
            <AboutServerCard serverType={serverType} />
          </div>
        </div>
      </div>
    </div>
  )
}
