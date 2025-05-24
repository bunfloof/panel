import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { NavItem } from '@/app/components/GlobalSidebar'

export function useCurrentNavItems(): NavItem[] {
  const pathname = usePathname()

  return useMemo(() => {
    // For server pages, show server-specific navigation
    if (pathname.startsWith('/server/')) {
      const serverIdMatch = pathname.match(/\/server\/([^/]+)/)
      const serverId = serverIdMatch ? serverIdMatch[1] : ''

      return [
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
          name: 'Databases',
          path: `/server/${serverId}/databases`,
          permission: 'database.read',
        },
        {
          name: 'Schedules',
          path: `/server/${serverId}/schedules`,
          permission: 'schedule.read',
        },
        {
          name: 'Users',
          path: `/server/${serverId}/users`,
          permission: 'user.read',
        },
        {
          name: 'Backups',
          path: `/server/${serverId}/backups`,
          permission: 'backup.read',
        },
        {
          name: 'Network',
          path: `/server/${serverId}/network`,
          permission: 'allocation.read',
        },
        {
          name: 'Startup',
          path: `/server/${serverId}/startup`,
          permission: 'startup.read',
        },
        {
          name: 'Settings',
          path: `/server/${serverId}/settings`,
          permission: 'startup.read',
        },
        {
          name: 'Activity',
          path: `/server/${serverId}/activity`,
          permission: 'activity.read',
        },
      ]
    }

    // For account pages, show account navigation
    if (pathname.startsWith('/account')) {
      return [
        {
          name: 'Account',
          path: '/account',
          exact: true,
          permission: null,
        },
        {
          name: 'API Credentials',
          path: '/account/api',
          permission: null,
        },
        {
          name: 'Activity',
          path: '/account/activity',
          permission: null,
        },
      ]
    }

    // For main pages, show main navigation
    return [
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
    ]
  }, [pathname])
}
