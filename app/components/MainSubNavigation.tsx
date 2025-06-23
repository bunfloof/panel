'use client'

import { usePathname } from 'next/navigation'
import SubNavigation, { NavItem } from './SubNavigation'

// Define the main navigation items
const mainNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    path: '/',
    exact: true,
    permission: null,
  },
  {
    name: 'Account',
    path: '/account',
    permission: null,
  },
  {
    name: 'Projects',
    path: '/projects',
    permission: null,
  },
  {
    name: 'Support',
    path: '/support',
    permission: null,
  },
  {
    name: 'About',
    path: '/about',
    permission: null,
  },
]

// Define paths where MainSubNavigation should not be shown
// Just add new paths to this array whenever you create a new section with its own navigation
const EXCLUDED_PATHS = [
  '/server/',
  // Add more paths here as your app grows, for example:
  // '/admin/',
  // '/settings/',
  // '/workspace/',
]

interface MainSubNavigationProps {
  children: React.ReactNode
}

export default function MainSubNavigation({
  children,
}: MainSubNavigationProps) {
  const pathname = usePathname()

  // Check if current path should exclude MainSubNavigation
  const shouldExclude = EXCLUDED_PATHS.some((path) => pathname?.startsWith(path))

  // Hide MainSubNavigation on excluded paths
  if (shouldExclude) {
    return <>{children}</>
  }

  return <SubNavigation customNavItems={mainNavItems}>{children}</SubNavigation>
}
