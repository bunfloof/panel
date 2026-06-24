'use client'

import SubNavigation, { NavItem } from './SubNavigation'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'

interface ServerSubNavigationProps {
  serverId: string
  children: React.ReactNode
}

export default function ServerSubNavigation({
  serverId,
  children,
}: ServerSubNavigationProps) {
  const { server } = useServerStore()
  const { data: userData } = useUserStore()

  // Construct the admin URL to bypass basePath
  const adminUrl =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.host}/admin/servers/view/${server?.internalId}`
      : `/admin/servers/view/${server?.internalId}`

  // Define server navigation items with their required permissions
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
      name: 'VSCode',
      path: `/server/${serverId}/vscode`,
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
      name: 'BeroBackups',
      path: `/server/${serverId}/berobackups`,
      exact: true,
      permission: null,
    },
    {
      name: 'BorgBackups',
      path: `/server/${serverId}/borgbackups`,
      exact: true,
      permission: null,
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
      name: 'Utilities',
      path: `/server/${serverId}/utilities`,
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

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <SubNavigation customNavItems={serverNavItems}>{children}</SubNavigation>
    </div>
  )
}
