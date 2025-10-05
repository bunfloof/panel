'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

/**
 * PageTitleUpdater handles dynamic page titles for the entire application.
 * It updates the document title based on the current pathname.
 */
export function PageTitleUpdater() {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname) return

    // Skip server pages - they're handled by the ServerLayout
    if (pathname.startsWith('/server/')) return

    // Get the first segment after the root
    const pathParts = pathname.split('/').filter(Boolean)

    // If we're at the root, use default title
    if (pathParts.length === 0) {
      document.title = 'Pterodactyl Panel'
      return
    }

    // Get the page name (first segment for top-level pages)
    const pageName = pathParts[0]

    // Capitalize and format the page name
    const formattedPageName = pageName
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')

    document.title = formattedPageName

    return () => {
      // Reset to default title when unmounting
      document.title = 'Pterodactyl Panel'
    }
  }, [pathname])

  // This component doesn't render anything
  return null
}
