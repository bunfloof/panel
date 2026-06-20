'use client'

import { Suspense, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import ServerSubNavigation from '../../components/ServerSubNavigation'
import SummerBanner from './SummerBanner'
import { ConflictStateRenderer } from '@/components/ConflictStateRenderer'
import { Spinner } from '@/components/ui/spinner'
import { useServerStateManager } from './ServerStateManager'
import WebSocketStatus from '@/components/WebSocketStatus'
import UploadOverlay from '@/components/UploadOverlay'

// Loading component to show while fetching server data
function ServerLoading() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="text-center">
        <Spinner className="mx-auto h-10 w-10 mb-4" />
        <div className="text-lg font-medium">Loading Server...</div>
      </div>
    </div>
  )
}

interface ServerLayoutProps {
  children: React.ReactNode
}

export default function ServerLayout({ children }: ServerLayoutProps) {
  const { server, loading, error, inConflictState, isConsoleTab, status } =
    useServerStateManager()
  
  // Show conflict screen if in conflict state or status indicates restoration
  const shouldShowConflict = inConflictState || status === 'restoring_backup'

  const pathname = usePathname()

  // Dynamically update page title based on current page and server name
  useEffect(() => {
    if (server?.name && pathname) {
      const pathParts = pathname.split('/').filter(Boolean)
      const pageName = pathParts[pathParts.length - 1]
      const formattedPageName = pageName
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')

      document.title = `${server.name} | ${formattedPageName}`
    }

    return () => {
      document.title = 'Pterodactyl Panel'
    }
  }, [server?.name, pathname])

  return (
    <ServerSubNavigation serverId={server?.id || ''}>
      <WebSocketStatus />

      {/* Show conflict state renderer when server is in a conflict state */}
      {shouldShowConflict && <ConflictStateRenderer />}

      {/* Show loading state */}
      {loading && !server && !shouldShowConflict && <ServerLoading />}

      {/* Show error state for non-conflict errors */}
      {error && !shouldShowConflict && (
        <div className="p-6 max-w-4xl mx-auto">
          <div className="rounded-lg bg-destructive/10 p-6 border border-destructive/20">
            <h3 className="text-lg font-semibold mb-2 text-destructive">
              Error Loading Server
            </h3>
            <p className="text-destructive/90">{error}</p>
          </div>
        </div>
      )}

      {/* Show content when not in conflict (or on console tab) */}
      <SummerBanner />
      <Suspense fallback={<ServerLoading />}>
        {server &&
          !loading &&
          !error &&
          (!shouldShowConflict || isConsoleTab) &&
          children}
      </Suspense>

      <UploadOverlay />
    </ServerSubNavigation>
  )
}
