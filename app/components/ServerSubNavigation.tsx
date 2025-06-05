'use client'

import SubNavigation, { NavItem } from './SubNavigation'

interface ServerSubNavigationProps {
  serverId: string
  children: React.ReactNode
}

export default function ServerSubNavigation({
  serverId,
  children,
}: ServerSubNavigationProps) {
  // Define server navigation items with their required permissions
  const serverNavItems: NavItem[] = [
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
      name: 'Mods',
      path: `/server/${serverId}/mods/curseforge`,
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

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <SubNavigation customNavItems={serverNavItems}>{children}</SubNavigation>
    </div>
  )
}
