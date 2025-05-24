'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect, useMemo } from 'react'
import { X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useSidebarStore } from '@/stores/sidebarStore'

export interface NavItem {
  name: string
  path: string
  exact?: boolean
  permission?: string | null
}

interface GlobalSidebarProps {
  navItems: NavItem[]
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

export default function GlobalSidebar({ navItems }: GlobalSidebarProps) {
  const pathname = usePathname()
  const [isMobile, setIsMobile] = useState(false)

  const { isOpen, close, setIsClient } = useSidebarStore()
  const { permissions } = useServerStore()
  const { isAdmin } = useUserStore()

  // Function to check if a path is active
  const isActive = (item: NavItem) => {
    if (item.exact) {
      return pathname.endsWith(item.path)
    } else {
      return pathname.includes(item.path)
    }
  }

  // Filter nav items based on permissions
  const filteredNavItems = useMemo(() => {
    return navItems.filter((item) =>
      hasPermission(item.permission, permissions, isAdmin)
    )
  }, [navItems, permissions, isAdmin])

  // Handle mobile/desktop detection and resize
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
    }

    // Set client flag and initial mobile state
    setIsClient(true)
    handleResize()

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [setIsClient])

  // Handle clicking on sidebar items for mobile
  const handleSidebarItemClick = () => {
    if (isMobile) {
      close()
    }
  }

  // Sidebar content component
  const sidebarContent = (
    <div className="w-64 h-full bg-gray-50 text-sm border-r border-gray-200 overflow-y-auto">
      {/* Sidebar header with close button */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <h2 className="font-semibold text-gray-900">Navigation</h2>
        <button
          onClick={close}
          className="p-1 text-gray-600 hover:text-gray-900 focus:outline-none rounded-md hover:bg-gray-100"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation items */}
      <div className="flex flex-col p-2">
        {filteredNavItems.map((item) => (
          <Link
            key={item.path}
            href={item.path}
            className={`py-2 px-4 rounded-md transition-colors duration-150 ${
              isActive(item)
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
  )

  // Mobile: Overlay behavior
  if (isMobile) {
    return (
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            {/* Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50"
              onClick={close}
            />

            {/* Sidebar */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.3 }}
              className="fixed left-0 top-0 h-full"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    )
  }

  // Desktop: Push behavior
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: 256 }}
          exit={{ width: 0 }}
          transition={{ type: 'tween', duration: 0.3 }}
          className="hidden md:block fixed left-0 top-0 h-full z-40 overflow-hidden"
        >
          {sidebarContent}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
