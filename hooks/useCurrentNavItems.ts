import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { NavItem } from '@/app/components/GlobalSidebar'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'

export function useCurrentNavItems(): NavItem[] {
  const pathname = usePathname()
  const { server } = useServerStore()
  const { data: userData } = useUserStore()

  return useMemo(() => {
    // For server pages, show server-specific navigation
    if (pathname?.startsWith('/server/')) {
      const serverIdMatch = pathname?.match(/\/server\/([^/]+)/)
      const serverId = serverIdMatch ? serverIdMatch[1] : ''

      // Construct the admin URL to bypass basePath
      const adminUrl =
        typeof window !== 'undefined'
          ? `${window.location.protocol}//${window.location.host}/admin/servers/view/${server?.internalId}`
          : `/admin/servers/view/${server?.internalId}`

      const serverNavItems: NavItem[] = [
        {
          name: 'Overview',
          path: `/server/${serverId}/overview`,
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
          name: 'Mods',
          path: `/server/${serverId}/mods/curseforge`,
          permission: 'file.read',
        },
        {
          name: 'Jars',
          path: `/server/${serverId}/jars`,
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
          name: 'KopiaBackups',
          path: `/server/${serverId}/kopiabackups`,
          permission: 'backup.read',
        },
        {
          name: 'BorgBackups',
          path: `/server/${serverId}/borgbackups`,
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

      // Only add Admin item if user is root admin
      if (userData?.rootAdmin) {
        serverNavItems.push({
          name: 'Admin',
          path: adminUrl,
          permission: null, // No permission check needed since we're already checking rootAdmin
          openInNewTab: true,
        })
      }

      return serverNavItems
    }

    // For main pages, show main navigation
    return [
      {
        name: 'Projects',
        path: '/projects',
        permission: null,
      },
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
  }, [pathname, server?.internalId, userData?.rootAdmin])
}
