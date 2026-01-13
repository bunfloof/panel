'use client'

import { Suspense, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import ServerSubNavigation from '../../components/ServerSubNavigation'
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
  // Get all server state from our custom hook
  const { server, loading, error, inConflictState, isConsoleTab } =
    useServerStateManager()

  const pathname = usePathname()

  // Dynamically update page title based on current page and server name
  useEffect(() => {
    if (server?.name && pathname) {
      // Extract the page name from the pathname
      // e.g., /server/abc123/console -> Console
      const pathParts = pathname.split('/').filter(Boolean)
      const pageName = pathParts[pathParts.length - 1]

      // Capitalize and format the page name
      const formattedPageName = pageName
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')

      document.title = `${server.name} | ${formattedPageName}`
    }

    return () => {
      // Reset to default title when leaving server pages
      document.title = 'Pterodactyl Panel'
    }
  }, [server?.name, pathname])

  return (
    <ServerSubNavigation serverId={server?.id || ''}>
      {/* WebSocket status banner - shows at top when there are connection issues */}
      <WebSocketStatus />

      {/* Show conflict state renderer for issues like suspended server or transferring */}
      {inConflictState && <ConflictStateRenderer />}

      {/* Show loading state */}
      {loading && !server && <ServerLoading />}

      {/* Show error state */}
      {error && !inConflictState && (
        <div className="p-6 max-w-4xl mx-auto">
          <div className="rounded-lg bg-destructive/10 p-6 border border-destructive/20">
            <h3 className="text-lg font-semibold mb-2 text-destructive">
              Error Loading Server
            </h3>
            <p className="text-destructive/90">{error}</p>
          </div>
        </div>
      )}

      {/* Show content:
          - When not in conflict state
          - OR when it's the console tab (which should always be visible)
      */}
      <Suspense fallback={<ServerLoading />}>
        {(!inConflictState || isConsoleTab) &&
          !loading &&
          !error &&
          server &&
          children}
      </Suspense>

      {/* Upload overlay - persists across all server pages */}
      <UploadOverlay />
    </ServerSubNavigation>
  )
}
