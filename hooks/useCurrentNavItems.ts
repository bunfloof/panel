import { usePathname } from 'next/navigation'
import { useMemo } from 'react'
import { VscVscode } from 'react-icons/vsc'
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
          icon: 'fa-sharp fa-solid fa-gauge-high',
        },
        {
          name: 'Console',
          path: `/server/${serverId}/console`,
          permission: 'websocket.connect',
          icon: 'fa-sharp fa-solid fa-terminal',
        },
        {
          name: 'Files',
          path: `/server/${serverId}/files`,
          permission: 'file.read',
          icon: 'fa-sharp fa-solid fa-folder-open',
        },
        {
          name: 'VSCode',
          path: `/server/${serverId}/vscode`,
          permission: 'file.read',
          icon: VscVscode,
        },
        {
          name: 'Mods',
          path: `/server/${serverId}/mods/curseforge`,
          permission: 'file.read',
          icon: 'fa-sharp fa-solid fa-puzzle-piece',
        },
        {
          name: 'Jars',
          path: `/server/${serverId}/jars`,
          permission: 'file.read',
          icon: 'fa-sharp fa-solid fa-box',
        },
        {
          name: 'Databases',
          path: `/server/${serverId}/databases`,
          permission: 'database.read',
          icon: 'fa-sharp fa-solid fa-database',
        },
        {
          name: 'Schedules',
          path: `/server/${serverId}/schedules`,
          permission: 'schedule.read',
          icon: 'fa-sharp fa-solid fa-calendar-clock',
        },
        {
          name: 'Users',
          path: `/server/${serverId}/users`,
          permission: 'user.read',
          icon: 'fa-sharp fa-solid fa-users',
        },
        {
          name: 'Backups',
          path: `/server/${serverId}/backups`,
          permission: 'backup.read',
          icon: 'fa-sharp fa-solid fa-cloud-arrow-up',
        },
        {
          name: 'BeroBackups',
          path: `/server/${serverId}/berobackups`,
          permission: 'backup.read',
          icon: 'fa-sharp fa-solid fa-clock-rotate-left',
        },
        {
          name: 'BorgBackups',
          path: `/server/${serverId}/borgbackups`,
          permission: 'backup.read',
          icon: 'fa-sharp fa-solid fa-vault',
        },
        {
          name: 'Network',
          path: `/server/${serverId}/network`,
          permission: 'allocation.read',
          icon: 'fa-sharp fa-solid fa-network-wired',
        },
        {
          name: 'Startup',
          path: `/server/${serverId}/startup`,
          permission: 'startup.read',
          icon: 'fa-sharp fa-solid fa-rocket-launch',
        },
        {
          name: 'Settings',
          path: `/server/${serverId}/settings`,
          permission: 'startup.read',
          icon: 'fa-sharp fa-solid fa-gear',
        },
        {
          name: 'Utilities',
          path: `/server/${serverId}/utilities`,
          permission: 'file.read',
          icon: 'fa-sharp fa-solid fa-wrench',
        },
        {
          name: 'Activity',
          path: `/server/${serverId}/activity`,
          permission: 'activity.read',
          icon: 'fa-sharp fa-solid fa-chart-line',
        },
      ]

      // Only add Admin item if user is root admin
      if (userData?.rootAdmin) {
        serverNavItems.push({
          name: 'Admin',
          path: adminUrl,
          permission: null, // No permission check needed since we're already checking rootAdmin
          openInNewTab: true,
          icon: 'fa-sharp fa-solid fa-shield-halved',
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
        icon: 'fa-sharp fa-solid fa-folder-tree',
      },
      {
        name: 'Dashboard',
        path: '/',
        exact: true,
        permission: null,
        icon: 'fa-sharp fa-solid fa-house',
      },
      {
        name: 'Account',
        path: '/account',
        permission: null,
        icon: 'fa-sharp fa-solid fa-user',
      },
      {
        name: 'Support',
        path: '/support',
        permission: null,
        icon: 'fa-sharp fa-solid fa-life-ring',
      },
      {
        name: 'About',
        path: '/about',
        permission: null,
        icon: 'fa-sharp fa-solid fa-circle-info',
      },
    ]
  }, [pathname, server?.internalId, userData?.rootAdmin])
}
