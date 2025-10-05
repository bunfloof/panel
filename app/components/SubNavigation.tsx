'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, ReactNode, useRef, useMemo } from 'react'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useSidebarStore } from '@/stores/sidebarStore'

export interface NavItem {
  name: string
  path: string
  exact?: boolean
  permission?: string | null
  openInNewTab?: boolean
}

interface SubNavigationProps {
  customNavItems: NavItem[]
  children?: ReactNode
}

// Check if user has permission for a specific feature
const hasPermission = (
  requiredPermission: string | null | undefined,
  permissions: string[],
  isAdmin: boolean
) => {
  // If no permission required, always show
  if (!requiredPermission) return true

  // Admin or user with wildcard permission can access everything
  if (isAdmin || permissions.includes('*')) return true

  // Check for specific permission
  return permissions.includes(requiredPermission)
}

export default function SubNavigation({
  customNavItems,
  children,
}: SubNavigationProps) {
  const pathname = usePathname()
  const navRef = useRef<HTMLDivElement>(null)
  const underlineRef = useRef<HTMLDivElement>(null)
  const [isInitialLoad, setIsInitialLoad] = useState(true)
  const [hoveredTabIndex, setHoveredTabIndex] = useState<number | null>(null)
  const [activeRoute, setActiveRoute] = useState('')
  const [isMobile, setIsMobile] = useState(false)

  // Use global sidebar store
  const {
    isOpen: sidebarOpen,
    toggle: toggleSidebar,
    isClient,
  } = useSidebarStore()

  // Get permissions from server store
  const { permissions } = useServerStore()
  const { isAdmin } = useUserStore()

  // Function to check if a path is active, considering the basePath
  const isActive = (path: string) => {
    return pathname?.endsWith(path) || pathname?.includes(`${path}/`)
  }

  // Filter nav items based on permissions
  const navItems = useMemo(() => {
    return customNavItems.filter((item) =>
      hasPermission(item.permission, permissions, isAdmin)
    )
  }, [permissions, isAdmin, customNavItems])

  // Handle mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Set active route based on the pathname
  useEffect(() => {
    // Find the matching nav item based on the current path
    const matchingNavItem = navItems.find((item) => {
      if (item.exact) {
        return pathname?.endsWith(item.path)
      } else {
        return pathname?.includes(item.path)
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

  // Determine if SubNavigation should be hidden (desktop sidebar is open)
  const shouldHideSubNav = isClient && !isMobile && sidebarOpen

  return (
    <div className="flex flex-col w-full">
      {/* Top navigation bar - hidden when desktop sidebar is open */}
      {!shouldHideSubNav && (
        <div className="sticky top-0 w-full bg-background border-b border-border z-10 text-sm">
          <div
            ref={navRef}
            className="flex items-center px-2 overflow-y-hidden relative overflow-x-auto custom-scrollbar"
          >
            <button
              onClick={toggleSidebar}
              className="mr-2 p-2 text-muted-foreground hover:text-foreground focus:outline-none flex-shrink-0 cursor-pointer"
            >
              {sidebarOpen ? (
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
                  target={item.openInNewTab ? '_blank' : undefined}
                  rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
                  className={`relative flex-shrink-0 inline-flex items-center py-3 px-3 no-underline whitespace-nowrap group ${
                    item.exact
                      ? pathname?.endsWith(item.path)
                        ? 'text-foreground pointer-events-none'
                        : 'text-muted-foreground'
                      : isActive(item.path)
                      ? 'text-foreground pointer-events-none'
                      : 'text-muted-foreground'
                  }`}
                  onMouseEnter={() => setHoveredTabIndex(index)}
                  onMouseLeave={() => setHoveredTabIndex(null)}
                >
                  <span className="relative z-10 w-full transition-colors duration-150 group-hover:text-foreground">
                    {item.name}
                  </span>
                  <motion.span
                    className="absolute inset-0 my-1 bg-accent rounded-md"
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
                    navRef.current?.querySelector(
                      `a[data-path="${activeRoute}"]`
                    )?.clientWidth || 0,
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
      )}

      {/* Main content - no longer needs to handle sidebar layout */}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}
