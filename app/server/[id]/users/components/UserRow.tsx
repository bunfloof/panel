'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Subuser } from '@/api/server/users/getServerSubusers'
import { RemoveSubuserButton } from './RemoveSubuserButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ShieldCheck, ShieldOff, Pencil } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { UserData } from '@/stores/userStore'

interface UserRowProps {
  subuser: Subuser
  currentUser: UserData
}

export function UserRow({ subuser, currentUser }: UserRowProps) {
  const params = useParams()
  const router = useRouter()
  const serverId = params?.id as string
  const [isSelf, setIsSelf] = useState(false)

  // Check if this subuser is the currently logged-in user
  useEffect(() => {
    // Check if this is the current user using various potential matching fields
    let isCurrentUser = false

    if (currentUser && subuser) {
      // Try UUID match first (most reliable)
      if (currentUser.uuid && subuser.uuid) {
        isCurrentUser = currentUser.uuid === subuser.uuid
      }

      // If UUID doesn't match, try email
      if (!isCurrentUser && currentUser.email && subuser.email) {
        isCurrentUser =
          currentUser.email.toLowerCase() === subuser.email.toLowerCase()
      }

      // As a last resort, try username
      if (!isCurrentUser && currentUser.username && subuser.username) {
        isCurrentUser =
          currentUser.username.toLowerCase() === subuser.username.toLowerCase()
      }
    }

    // Log diagnostic info to console
    console.log('UserRow comparison:', {
      currentUser: currentUser
        ? {
            uuid: currentUser.uuid,
            email: currentUser.email,
            username: currentUser.username,
          }
        : null,
      subuser: {
        uuid: subuser.uuid,
        email: subuser.email,
        username: subuser.username,
        permissions: subuser.permissions,
      },
      isCurrentUser,
    })

    setIsSelf(isCurrentUser)
  }, [currentUser, subuser])

  // Filter out the websocket.connect permission since it's managed separately
  const permissionCount = subuser.permissions.filter(
    (permission) => permission !== 'websocket.connect'
  ).length

  return (
    <div className="bg-card flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg">
      <div className="flex items-center space-x-4 mb-4 sm:mb-0">
        <Avatar>
          <AvatarImage src={subuser.image} alt={subuser.username} />
          <AvatarFallback>
            {subuser.username.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div>
          <p className="font-medium">
            {subuser.email || subuser.username}
            {isSelf && (
              <Badge className="ml-2" variant="outline">
                You
              </Badge>
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {subuser.email ? subuser.username : 'Username not available'}
          </p>
        </div>
      </div>

      <div className="flex flex-1 justify-between sm:justify-end items-center gap-4">
        <div className="flex items-center">
          {subuser.twoFactorEnabled ? (
            <Badge variant="outline" className="flex gap-1 items-center">
              <ShieldCheck className="h-3 w-3" />
              <span>2FA Enabled</span>
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="flex gap-1 items-center text-destructive"
            >
              <ShieldOff className="h-3 w-3" />
              <span>No 2FA</span>
            </Badge>
          )}
        </div>

        <div className="hidden sm:block">
          <Badge variant="secondary">{permissionCount} Permissions</Badge>
        </div>

        <div className="flex items-center space-x-2">
          {!isSelf && (
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  router.push(`/server/${serverId}/users/${subuser.uuid}`)
                }
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <RemoveSubuserButton subuser={subuser} />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
