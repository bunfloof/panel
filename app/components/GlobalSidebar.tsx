'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect, useMemo } from 'react'
import { X, LogOut, User as UserIcon, Cog, ChevronsUpDown } from 'lucide-react'
import type { IconType } from 'react-icons'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from 'next-themes'
import { useUserStore } from '@/stores/userStore'
import { useServerStore } from '@/stores/serverStore'
import { useSidebarStore } from '@/stores/sidebarStore'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getGravatarUrl } from '@/lib/gravatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import ServerInfoSection from './ServerInfoSection'

export interface NavItem {
  name: string
  path: string
  exact?: boolean
  permission?: string | null
  openInNewTab?: boolean
  icon?: string | IconType // Font Awesome class (e.g., "fa-solid fa-house") or a react-icons component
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
  const router = useRouter()
  const [isMobile, setIsMobile] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const { theme } = useTheme()

  const { isOpen, close, setIsClient } = useSidebarStore()
  const { data: user, isAdmin, logout: userLogout } = useUserStore()
  const { permissions: serverPermissions } = useServerStore()

  // Check if we're on a server page
  const isServerPage = pathname?.startsWith('/server/')

  // Function to check if a path is active
  const isActive = (item: NavItem) => {
    if (item.exact) {
      return pathname?.endsWith(item.path)
    } else {
      return pathname?.includes(item.path)
    }
  }

  // Filter nav items based on permissions
  const filteredNavItems = useMemo(() => {
    // Use server permissions only on server pages, empty array otherwise
    const permissions = isServerPage ? serverPermissions : []

    return navItems.filter((item) =>
      hasPermission(item.permission, permissions, isAdmin)
    )
  }, [navItems, isAdmin, serverPermissions, isServerPage])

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

  // Handle logout
  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await userLogout()
      router.push('/oauth2-shibboleth/v1/profile')
      router.refresh()
    } catch (error) {
      toast.error('Failed to log out' + error)
      setIsLoggingOut(false)
    }
  }

  // Sidebar content component
  const sidebarContent = (
    <div className="w-64 h-full bg-sidebar text-sm border-r border-sidebar-border flex flex-col">
      {/* Scrollable content area that includes header, server info, and navigation */}
      <div className="flex-1 overflow-y-auto">
        {/* Sidebar header with close button */}
        <div className="flex items-center justify-between p-4 border-b border-sidebar-border max-h-[3.5rem]">
          <h2 className="font-semibold text-sidebar-foreground">
            <Link href="/" className="flex items-center">
              {theme === 'springracks' ? (
                <Image
                  src="/app/images/springrackslogo1.png"
                  alt="Springracks"
                  width={140}
                  height={32}
                  className="h-8 w-auto"
                  priority
                />
              ) : (
                <span className="text-xl font-bold">Pterodactyl</span>
              )}
            </Link>
          </h2>
          <button
            onClick={close}
            className="p-1 text-muted-foreground hover:text-sidebar-foreground focus:outline-none rounded-md hover:bg-sidebar-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Server Information Section - only show on server pages */}
        {isServerPage && <ServerInfoSection />}

        {/* Navigation items */}
        <div className="flex flex-col p-2">
          {filteredNavItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              target={item.openInNewTab ? '_blank' : undefined}
              rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
              className={`py-2 px-4 rounded-md transition-colors duration-150 flex items-center gap-2 ${
                isActive(item)
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              }`}
              onClick={handleSidebarItemClick}
            >
              {item.icon &&
                (typeof item.icon === 'string' ? (
                  <i className={`${item.icon} w-4 text-center`} />
                ) : (
                  <item.icon className="w-4 text-center text-[1.15em]" />
                ))}
              {item.name}
            </Link>
          ))}
        </div>
      </div>

      {/* User Profile Section at Bottom - always visible */}
      {user && (
        <div className="p-1 border-t border-sidebar-border bg-sidebar flex-shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="w-full h-auto p-3 justify-start hover:bg-sidebar-accent"
              >
                <Avatar className="h-8 w-8 rounded-full">
                  <AvatarImage
                    src={getGravatarUrl(user.email, 64)}
                    alt={user.username}
                  />
                  <AvatarFallback className="bg-card text-primary rounded-full">
                    {user.username.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {user.username === 'adm' ? 'Cozmo' : user.username}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {user.email === 'bun@foxomy.com'
                      ? 'cozmo@furweb.com'
                      : user.email}
                  </span>
                </div>
                <ChevronsUpDown className="ml-auto h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-56"
              side={isMobile ? 'top' : 'right'}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar className="h-8 w-8 rounded-full">
                    <AvatarImage
                      src={getGravatarUrl(user.email, 64)}
                      alt={user.username}
                    />
                    <AvatarFallback className="bg-card text-primary rounded-full">
                      {user.username.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {user.username}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push('/account')}>
                <UserIcon className="mr-2 h-4 w-4" />
                <span>Account</span>
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem
                  onClick={() => window.open('/admin', '_blank')}
                >
                  <Cog className="mr-2 h-4 w-4" />
                  <span>Admin</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="text-red-500 focus:text-red-500"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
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
