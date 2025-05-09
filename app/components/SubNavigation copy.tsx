'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, ReactNode, useRef } from 'react'
import { Menu, X } from 'lucide-react';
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

  // Function to check if a path is active
  const isActive = (path: string) => {
    return pathname.includes(path)
  }

  const navItems = [
    { name: 'Overview', path: `/server/${serverId}`, exact: true },
    { name: 'Console', path: `/server/${serverId}/console` },
    { name: 'Files', path: `/server/${serverId}/files` },
  ]

  // Sidebar state management
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    // Check localStorage when available (client-side only)
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      const saved = localStorage.getItem('sidebarOpen')
      return saved !== null ? JSON.parse(saved) : true
    }
    return false
  })

  // Set active route on path change
  useEffect(() => {
    setActiveRoute(pathname)
  }, [pathname])

  // Handle initial underline positioning
  useEffect(() => {
    const updateActiveTab = () => {
      const activeTab = navRef.current?.querySelector(
        `a[href="${activeRoute}"]`
      ) as HTMLElement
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
  }, [activeRoute, isInitialLoad])

  // Update localStorage when sidebar state changes
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      localStorage.setItem('sidebarOpen', JSON.stringify(isSidebarOpen))
    }
  }, [isSidebarOpen])

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== 'undefined') {
        if (window.innerWidth >= 768) {
          const saved = localStorage.getItem('sidebarOpen')
          setIsSidebarOpen(saved !== null ? JSON.parse(saved) : true)
        } else {
          setIsSidebarOpen(false)
        }
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
    }
  }, [])

  // Toggle sidebar function
  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const newState = !prev
      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
        localStorage.setItem('sidebarOpen', JSON.stringify(newState))
      }
      return newState
    })
  }

  // Handle clicking on sidebar items for mobile
  const handleSidebarItemClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsSidebarOpen(false)
    }
  }

  return (
    <div className="flex flex-col w-full">
      {/* Top navigation bar */}
      <div className="sticky top-0 w-full bg-white border-b border-gray-200 z-10 text-sm">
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
                className={`relative flex-shrink-0 inline-flex items-center py-3 px-3 no-underline whitespace-nowrap group ${
                  item.exact
                    ? pathname === item.path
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
          {!isInitialLoad && (
            <motion.div
              className="absolute bottom-0 left-0 h-[2px] bg-cyan-600"
              initial={false}
              animate={{
                width:
                  navRef.current?.querySelector(`a[href="${activeRoute}"]`)
                    ?.clientWidth || 0,
                x:
                  (
                    navRef.current?.querySelector(
                      `a[href="${activeRoute}"]`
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
        {/* Sidebar - only takes up space when open on desktop */}
        <div
          className={`w-64 bg-gray-50 text-sm border-r transition-all duration-300 
            ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} 
            fixed z-40`}
          style={{
            top: '6.3rem',
            bottom: 0,
            height: 'calc(100vh - 6.3rem)',
            overflowY: 'auto',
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
                    ? pathname === item.path
                      ? 'bg-gray-200 text-gray-900 font-medium'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    : isActive(item.path)
                    ? 'bg-gray-200 text-gray-900 font-medium'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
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
          className={`flex-1 p-6 overflow-auto transition-all duration-300 ${
            isSidebarOpen ? 'md:ml-64' : ''
          }`}
          style={{ width: '100%' }}
        >
          {/* This is where your page content will be rendered */}
          {children}
        </div>
      </div>

      {/* Overlay for mobile */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          style={{ top: '6.3rem' }}
        ></div>
      )}
    </div>
  )
}
