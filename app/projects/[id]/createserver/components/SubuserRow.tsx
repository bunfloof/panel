'use client'

import { Subuser } from '@/api/server/users/getServerSubusers'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { ShieldCheck, ShieldOff, Settings } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

interface SubuserRowProps {
  subuser: Subuser
  isSelected: boolean
  hasPermissions: boolean
  selectedPermissions?: string[]
  currentUserPermissions?: string[]
  onToggleSelect: (selected: boolean) => void
  onManagePermissions: () => void
}

export function SubuserRow({
  subuser,
  isSelected,
  hasPermissions,
  selectedPermissions,
  currentUserPermissions = [],
  onToggleSelect,
  onManagePermissions,
}: SubuserRowProps) {
  // Use selectedPermissions if provided (for selected users), otherwise use original permissions
  const permissionsToCount = selectedPermissions || subuser.permissions

  // Filter permissions to only include those the current user can assign
  // If currentUserPermissions is empty, assume no restrictions (server owner)
  const assignablePermissions =
    currentUserPermissions.length === 0
      ? permissionsToCount
      : permissionsToCount.filter((permission) =>
          currentUserPermissions.includes(permission)
        )

  // Count only assignable permissions
  const permissionCount = assignablePermissions.length

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center p-4 border rounded-lg transition-colors ${
        isSelected ? 'bg-accent/10 border-accent' : ''
      }`}
    >
      <div className="flex items-center gap-4 mb-3 sm:mb-0 sm:flex-1">
        <Checkbox checked={isSelected} onCheckedChange={onToggleSelect} />

        <Avatar className="flex-shrink-0">
          <AvatarImage src={subuser.image} alt={subuser.username} />
          <AvatarFallback>
            {subuser.username.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <p className="font-medium truncate">
            {subuser.email || subuser.username}
          </p>
          <p className="text-sm text-muted-foreground truncate">
            {subuser.email ? subuser.username : 'Username not available'}
          </p>
        </div>
      </div>

      {/* Mobile layout: stack badges and button vertically */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        {/* Badges row */}
        <div className="flex items-center gap-2 flex-wrap">
          {subuser.twoFactorEnabled ? (
            <Badge
              variant="outline"
              className="flex gap-1 items-center text-xs"
            >
              <ShieldCheck className="h-3 w-3" />
              <span className="hidden xs:inline">2FA Enabled</span>
              <span className="xs:hidden">2FA</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="flex gap-1 items-center text-destructive text-xs"
            >
              <ShieldOff className="h-3 w-3" />
              <span className="hidden xs:inline">No 2FA</span>
              <span className="xs:hidden">No 2FA</span>
            </Badge>
          )}

          <Badge variant="secondary" className="text-xs">
            {permissionCount} Perms
          </Badge>
        </div>

        {/* Button */}
        {isSelected && (
          <Button
            variant="outline"
            size="sm"
            onClick={onManagePermissions}
            className={`w-full sm:w-auto text-xs ${
              hasPermissions ? 'text-primary' : ''
            }`}
          >
            <Settings className="h-3 w-3 mr-1" />
            <span className="hidden sm:inline">
              {hasPermissions ? 'Edit Permissions' : 'Set Permissions'}
            </span>
            <span className="sm:hidden">
              {hasPermissions ? 'Edit' : 'Set'} Perms
            </span>
          </Button>
        )}
      </div>
    </div>
  )
}
