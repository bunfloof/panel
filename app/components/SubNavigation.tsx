'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, ReactNode, useRef, useMemo } from 'react'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'

interface SubNavigationProps {
  serverId: string
  children?: ReactNode
}

export default function SubNavigation({
  serverId,
  children,
}: SubNavigationProps) {
  const pathname = usePathname()
  const navRef = useRef<HTMLDivElement>(null)
  const subNavRef = useRef<HTMLDivElement>(null)
  const underlineRef = useRef<HTMLDivElement>(null)
  const [isInitialLoad, setIsInitialLoad] = useState(true)
  const [hoveredTabIndex, setHoveredTabIndex] = useState<number | null>(null)
  const [activeRoute, setActiveRoute] = useState('')
  const [scrollY, setScrollY] = useState(0)
  const [sidebarTopPosition, setSidebarTopPosition] = useState(0)

  // Sidebar state - initialized with false to match server rendering
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  // Hydration safety flag
  const [isClient, setIsClient] = useState(false)

  // Get permissions from server store
  const { permissions } = useServerStore()
  const { isAdmin, data: userData } = useUserStore()

  // Function to check if a path is active, considering the basePath
  const isActive = (path: string) => {
    return pathname.endsWith(path) || pathname.includes(`${path}/`)
  }

  // Check if user has permission for a specific feature
  const hasPermission = (requiredPermission: string | null) => {
    // If no permission required, always show
    if (!requiredPermission) return true

    // Admin or user with wildcard permission can access everything
    if (isAdmin || permissions.includes('*')) return true

    // Check for specific permission
    return permissions.includes(requiredPermission)
  }

  // Create navigation items with their required permissions
  const allNavItems = [
    {
      name: 'Overview',
      path: `/server/${serverId}`,
      exact: true,
      permission: null,
    },
    {
      name: 'Console',
      path: `/server/${serverId}/console`,
      permission: 'websocket.connect',
    },
    {
      name: 'Files',
      path: `/server/${serverId}/files`,
      permission: 'file.read',
    },
    {
      name: 'Backups',
      path: `/server/${serverId}/backups`,
      permission: 'backup.read',
    },
    {
      name: 'Databases',
      path: `/server/${serverId}/databases`,
      permission: 'database.read',
    },
    {
      name: 'Settings',
      path: `/server/${serverId}/settings`,
      permission: 'startup.read',
    },
    {
      name: 'Schedules',
      path: `/server/${serverId}/schedules`,
      permission: 'schedule.read',
    },
    {
      name: 'Network',
      path: `/server/${serverId}/network`,
      permission: 'allocation.read',
    },
    {
      name: 'Users',
      path: `/server/${serverId}/users`,
      permission: 'user.read',
    },
    {
      name: 'Startup',
      path: `/server/${serverId}/startup`,
      permission: 'startup.read',
    },
    {
      name: 'Activity',
      path: `/server/${serverId}/activity`,
      permission: 'activity.read',
    },
  ]

  // Filter nav items based on permissions
  const navItems = useMemo(() => {
    // For debugging
    console.log('Permissions:', {
      permissions,
      isAdmin,
      filtered: allNavItems
        .filter((item) => hasPermission(item.permission))
        .map((i) => i.name),
    })

    return allNavItems.filter((item) => hasPermission(item.permission))
  }, [permissions, isAdmin])

  // Update sidebar position when scrolling (for mobile)
  useEffect(() => {
    if (!isClient || !subNavRef.current || !isSidebarOpen) return

    const updateSidebarPosition = () => {
      if (window.innerWidth < 768 && subNavRef.current) {
        const subNavBottom = subNavRef.current.getBoundingClientRect().bottom
        setSidebarTopPosition(subNavBottom)
      }
    }

    const handleScroll = () => {
      setScrollY(window.scrollY)
      updateSidebarPosition()
    }

    // Initial update
    updateSidebarPosition()

    // Update on scroll
    window.addEventListener('scroll', handleScroll)
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [isClient, isSidebarOpen])

  // Set active route based on the pathname
  useEffect(() => {
    // Find the matching nav item based on the current path
    const matchingNavItem = navItems.find((item) => {
      if (item.exact) {
        return pathname.endsWith(item.path)
      } else {
        return pathname.includes(item.path)
      }
    })

    if (matchingNavItem) {
      setActiveRoute(matchingNavItem.path)
    }
  }, [pathname, navItems])

  // Handle initial underline positioning
  useEffect(() => {
    if (!isClient) return

    const updateActiveTab = () => {
      // Find the link with href matching the active route
      const navLinks = navRef.current?.querySelectorAll(
        'a'
      ) as NodeListOf<HTMLElement>
      const activeTab = Array.from(navLinks || []).find(
        (link) => link.getAttribute('data-path') === activeRoute
      ) as HTMLElement | undefined

      if (activeTab && underlineRef.current) {
        if (isInitialLoad) {
          underlineRef.current.style.width = `${activeTab.clientWidth}px`
          underlineRef.current.style.transform = `translateX(${activeTab.offsetLeft}px)`
          setTimeout(() => setIsInitialLoad(false), 50)
        }
      }
    }

    updateActiveTab()
    const timeoutId = setTimeout(updateActiveTab, 100)

    return () => clearTimeout(timeoutId)
  }, [activeRoute, isInitialLoad, isClient])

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

      // Update sidebar position on resize
      if (subNavRef.current && window.innerWidth < 768) {
        const subNavBottom = subNavRef.current.getBoundingClientRect().bottom
        setSidebarTopPosition(subNavBottom)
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

    // Update sidebar position on toggle
    if (!isSidebarOpen && subNavRef.current && window.innerWidth < 768) {
      const subNavBottom = subNavRef.current.getBoundingClientRect().bottom
      setSidebarTopPosition(subNavBottom)
    }
  }

  // Handle clicking on sidebar items for mobile
  const handleSidebarItemClick = () => {
    if (isClient && window.innerWidth < 768) {
      setIsSidebarOpen(false)
    }
  }

  return (
    <div className="flex flex-col w-full">
      {/* Top navigation bar - sticky */}
      <div
        ref={subNavRef}
        className="sticky top-0 w-full bg-white border-b border-gray-200 z-10 text-sm"
      >
        <div
          ref={navRef}
          className="flex items-center px-2 overflow-y-hidden relative overflow-x-auto custom-scrollbar"
        >
          <button
            onClick={toggleSidebar}
            className="mr-2 p-2 text-gray-600 hover:text-gray-900 focus:outline-none flex-shrink-0 cursor-pointer"
          >
            {isSidebarOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
          <div className="flex space-x-1">
            {navItems.map((item, index) => (
              <Link
                key={item.path}
                href={item.path}
                data-path={item.path}
                className={`relative flex-shrink-0 inline-flex items-center py-3 px-3 no-underline whitespace-nowrap group ${
                  item.exact
                    ? pathname.endsWith(item.path)
                      ? 'text-gray-900 pointer-events-none'
                      : 'text-gray-600'
                    : isActive(item.path)
                    ? 'text-gray-900 pointer-events-none'
                    : 'text-gray-600'
                }`}
                onMouseEnter={() => setHoveredTabIndex(index)}
                onMouseLeave={() => setHoveredTabIndex(null)}
              >
                <span className="relative z-10 w-full transition-colors duration-150 group-hover:text-gray-900">
                  {item.name}
                </span>
                <motion.span
                  className="absolute inset-0 my-1 bg-gray-200 rounded-md"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: hoveredTabIndex === index ? 0.5 : 0,
                  }}
                  transition={{ duration: 0.15 }}
                ></motion.span>
              </Link>
            ))}
          </div>

          {/* Initial underline for active tab */}
          <div
            ref={underlineRef}
            className={`absolute bottom-0 left-0 h-[2px] bg-cyan-600 transition-all duration-300 ${
              isInitialLoad ? '' : 'hidden'
            }`}
          />

          {/* Animated underline for active tab */}
          {isClient && !isInitialLoad && (
            <motion.div
              className="absolute bottom-0 left-0 h-[2px] bg-cyan-600"
              initial={false}
              animate={{
                width:
                  navRef.current?.querySelector(`a[data-path="${activeRoute}"]`)
                    ?.clientWidth || 0,
                x:
                  (
                    navRef.current?.querySelector(
                      `a[data-path="${activeRoute}"]`
                    ) as HTMLElement
                  )?.offsetLeft || 0,
              }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
          )}
        </div>
      </div>

      {/* Main content with sidebar */}
      <div className="relative flex">
        {/* Desktop Sidebar - sticky position instead of fixed */}
        {isClient && window.innerWidth >= 768 && (
          <div
            className={`sticky top-0 h-screen bg-gray-50 text-sm border-r overflow-y-auto transition-all duration-300 ease-in-out ${
              isSidebarOpen ? 'w-64' : 'w-0'
            }`}
            style={{
              top: navRef.current ? navRef.current.offsetHeight : 0,
              height: navRef.current
                ? `calc(100vh - ${navRef.current.offsetHeight}px)`
                : '100vh',
            }}
          >
            <div className="flex flex-col p-2">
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
          </div>
        )}

        {/* Main content */}
        <div className={`flex-1 transition-all duration-300 ease-in-out`}>
          {children}
        </div>
      </div>

      {/* Mobile overlay and sidebar */}
      {isClient && window.innerWidth < 768 && isSidebarOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-30"
            onClick={() => setIsSidebarOpen(false)}
            style={{
              top: sidebarTopPosition,
            }}
          ></div>

          {/* Mobile sidebar - fixed positioned */}
          <div
            className={`w-64 bg-gray-50 text-sm border-r fixed left-0 z-40 overflow-y-auto transition-all duration-300 ease-in-out
              ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
            style={{
              top: sidebarTopPosition,
              height: `calc(100vh - ${sidebarTopPosition}px)`,
            }}
          >
            <div className="flex flex-col p-2">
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
          </div>
        </>
      )}
    </div>
  )
}
