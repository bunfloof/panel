'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, ReactNode } from 'react'
import { Menu, X } from 'lucide-react'

interface SidebarNavigationProps {
  serverId: string
  children?: ReactNode
}

export default function SidebarNavigation({
  serverId,
  children,
}: SidebarNavigationProps) {
  const pathname = usePathname()

  // Sidebar state - initialized with false to match server rendering
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  // Hydration safety flag
  const [isClient, setIsClient] = useState(false)

  // Function to check if a path is active
  const isActive = (path: string) => {
    return pathname.endsWith(path) || pathname.includes(`${path}/`)
  }

  // Create navigation items
  const navItems = [
    { name: 'Overview', path: `/server/${serverId}`, exact: true },
    { name: 'Console', path: `/server/${serverId}/console` },
    { name: 'Files', path: `/server/${serverId}/files` },
  ]

  // Mark client-side hydration as complete
  useEffect(() => {
    setIsClient(true)

    // Now that we're on the client, we can safely check localStorage
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      const saved = localStorage.getItem('sidebarOpen')
      setIsSidebarOpen(saved !== null ? JSON.parse(saved) : true)
    }
  }, [])

  // Handle resize events
  useEffect(() => {
    if (!isClient) return

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        const saved = localStorage.getItem('sidebarOpen')
        setIsSidebarOpen(saved !== null ? JSON.parse(saved) : true)
      } else {
        setIsSidebarOpen(false)
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [isClient])

  // Update localStorage when sidebar state changes
  useEffect(() => {
    if (!isClient) return

    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      localStorage.setItem('sidebarOpen', JSON.stringify(isSidebarOpen))
    }
  }, [isSidebarOpen, isClient])

  // Toggle sidebar function
  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev)
  }

  // Handle clicking on sidebar items for mobile
  const handleSidebarItemClick = () => {
    if (isClient && window.innerWidth < 768) {
      setIsSidebarOpen(false)
    }
  }

  return (
    <div className="flex">
      {/* Toggle Button - Always visible */}
      <button
        onClick={toggleSidebar}
        className="fixed top-4 left-4 z-50 p-2 bg-white rounded-md shadow-md text-gray-600 hover:text-gray-900 focus:outline-none"
        aria-label={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
      >
        {isSidebarOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <Menu className="w-5 h-5" />
        )}
      </button>

      {/* Desktop Sidebar */}
      {isClient && (
        <aside
          className={`bg-gray-50 text-sm border-r overflow-y-auto transition-all duration-300 ease-in-out flex-shrink-0 ${
            isSidebarOpen ? 'w-64' : 'w-0'
          } ${window.innerWidth < 768 ? 'fixed left-0 h-full z-40' : ''}`}
        >
          <div className="flex flex-col p-2">
            {' '}
            {/* Add padding top to accommodate the toggle button */}
            {navItems.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                className={`py-2 px-4 rounded-md transition-colors duration-150${
                  item.exact
                    ? pathname.endsWith(item.path)
                      ? ' bg-gray-200 text-gray-900 font-medium'
                      : ' text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    : isActive(item.path)
                    ? ' bg-gray-200 text-gray-900 font-medium'
                    : ' text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
                onClick={handleSidebarItemClick}
              >
                {item.name}
              </Link>
            ))}
          </div>
        </aside>
      )}

      {/* Overlay for mobile */}
      {isClient && window.innerWidth < 768 && isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30"
          onClick={() => setIsSidebarOpen(false)}
        ></div>
      )}

      {/* Main content */}
      <div className="flex-1 transition-all duration-300 ease-in-out">
        {children}
      </div>
    </div>
  )
}
