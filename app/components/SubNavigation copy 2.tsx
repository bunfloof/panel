'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, ReactNode, useRef, useCallback } from 'react'
import { Menu, X } from 'lucide-react'
import { motion } from 'framer-motion'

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
  const underlineRef = useRef<HTMLDivElement>(null)
  const [isInitialLoad, setIsInitialLoad] = useState(true)
  const [hoveredTabIndex, setHoveredTabIndex] = useState<number | null>(null)
  const [activeRoute, setActiveRoute] = useState('')

  // New refs and state for nav height calculations
  const mainNavRef = useRef<HTMLDivElement>(null)
  const subNavRef = useRef<HTMLDivElement>(null)
  const [navHeight, setNavHeight] = useState(0)
  const [scrollY, setScrollY] = useState(0)
  const [isSubNavEntered, setIsSubNavEntered] = useState(false)
  
  // Sidebar state - initialized with false to match server rendering
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  
  // Hydration safety flag
  const [isClient, setIsClient] = useState(false)

  // Function to check if a path is active, considering the basePath
  const isActive = (path: string) => {
    return pathname.endsWith(path) || pathname.includes(`${path}/`)
  }

  // Create navigation items
  const navItems = [
    { name: 'Overview', path: `/server/${serverId}`, exact: true },
    { name: 'Console', path: `/server/${serverId}/console` },
    { name: 'Files', path: `/server/${serverId}/files` },
  ]

  // Calculate nav height based on scroll position
  const calculateNavHeight = useCallback(() => {
    if (!isClient) return
    
    const mainNavHeight = 3.5 * 16; // 3.5rem in pixels (hardcoded main nav height)
    const subNavHeight = subNavRef.current?.offsetHeight ?? 0;
    const totalHeight = mainNavHeight + subNavHeight;
    
    // Adjust height based on scroll position, but don't go below subNavHeight
    const adjustedHeight = Math.max(subNavHeight, totalHeight - scrollY);
    
    setNavHeight(adjustedHeight);
  }, [scrollY, isClient]);

  // Handle the subNav being fully rendered
  const handleSubNavEntered = () => {
    setIsSubNavEntered(true);
  };

  // Set active route based on the pathname, ignoring any basePath prefix
  useEffect(() => {
    // Find the matching nav item based on the current path
    const matchingNavItem = navItems.find(item => {
      if (item.exact) {
        // For exact matches, compare the end of the pathname with the item path
        return pathname.endsWith(item.path)
      } else {
        // For partial matches, check if the pathname includes the item path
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
      const navLinks = navRef.current?.querySelectorAll('a') as NodeListOf<HTMLElement>
      const activeTab = Array.from(navLinks || []).find(
        link => link.getAttribute('data-path') === activeRoute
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
    if (window.innerWidth >= 768) {
      const saved = localStorage.getItem('sidebarOpen')
      setIsSidebarOpen(saved !== null ? JSON.parse(saved) : true)
    }
  }, [])

  // Calculate nav height when subNav is entered
  useEffect(() => {
    if (isSubNavEntered && isClient) {
      calculateNavHeight();
      // Call after a short delay to ensure all elements are properly rendered
      setTimeout(calculateNavHeight, 100);
    }
  }, [isSubNavEntered, calculateNavHeight, isClient]);

  // Handle scroll and resize events
  useEffect(() => {
    if (!isClient) return
    
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };

    const handleResize = () => {
      calculateNavHeight();
      
      if (window.innerWidth >= 768) {
        const saved = localStorage.getItem('sidebarOpen')
        setIsSidebarOpen(saved !== null ? JSON.parse(saved) : true)
      } else {
        setIsSidebarOpen(false)
      }
    };

    window.addEventListener('scroll', handleScroll);
    window.addEventListener('resize', handleResize);
    
    // Initial calculation
    handleScroll();
    calculateNavHeight();
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, [calculateNavHeight, isClient]);

  // Update localStorage when sidebar state changes
  useEffect(() => {
    if (!isClient) return
    
    if (window.innerWidth >= 768) {
      localStorage.setItem('sidebarOpen', JSON.stringify(isSidebarOpen))
    }
  }, [isSidebarOpen, isClient])

  // Toggle sidebar function
  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const newState = !prev
      return newState
    })
  }

  // Handle clicking on sidebar items for mobile
  const handleSidebarItemClick = () => {
    if (isClient && window.innerWidth < 768) {
      setIsSidebarOpen(false)
    }
  }
  
  // Trigger subNav entered when component mounts
  useEffect(() => {
    if (isClient) {
      handleSubNavEntered();
    }
  }, [isClient]);

  return (
    <div className="flex flex-col w-full">
      {/* Top navigation bar */}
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

      {/* Main content area with sidebar */}
      <div className="flex flex-grow">
        {/* Sidebar - positioned dynamically based on navHeight */}
        <div
          className={`w-64 bg-gray-50 text-sm border-r transition-all duration-300 
            ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} 
            fixed z-40`}
          style={{
            top: `${navHeight}px`,
            height: `calc(100vh - ${navHeight}px)`,
            overflowY: 'auto',
            transition: 'transform 0.3s ease-in-out, top 0.2s, height 0.2s'
          }}
        >
          {/* Sidebar content */}
          <div className="flex flex-col p-2">
            {navItems.map((item, index) => (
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

        {/* Main content - dynamically adjusts width based on sidebar state */}
        <div
          className={`flex-1 overflow-auto transition-all duration-300 ${
            isSidebarOpen ? 'md:ml-64' : ''
          }`}
          style={{ width: '100%' }}
        >
          {/* This is where your page content will be rendered */}
          {children}
        </div>
      </div>

      {/* Overlay for mobile - positioned dynamically based on navHeight */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          style={{ 
            top: `${navHeight}px`,
            height: `calc(100vh - ${navHeight}px)`
          }}
        ></div>
      )}
    </div>
  )
}