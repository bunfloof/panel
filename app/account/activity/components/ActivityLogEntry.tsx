'use client'

import { ActivityLog } from '@/api/account/activity'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { format, formatDistanceToNowStrict } from 'date-fns'
import Link from 'next/link'
import { Terminal, FolderOpen } from 'lucide-react'
import ActivityLogMetaDialog from './ActivityLogMetaDialog'
import { getGravatarUrl } from '@/lib/gravatar'
import { getActivityDescription } from '@/lib/activityDescriptions'

interface ActivityLogEntryProps {
  activity: ActivityLog
  children?: React.ReactNode
}

export default function ActivityLogEntry({
  activity,
  children,
}: ActivityLogEntryProps) {
  const actor = activity.relationships?.actor
  const formattedTimestamp = format(activity.timestamp, 'MMM do, yyyy H:mm:ss')
  const timeAgo = formatDistanceToNowStrict(activity.timestamp, {
    addSuffix: true,
  })

  // Get the human-readable description for the activity
  const description = getActivityDescription(
    activity.event,
    activity.properties
  )

  // Get gravatar URL for the actor
  const avatarUrl = actor?.email
    ? getGravatarUrl(actor.email, 64, 'identicon')
    : null

  return (
    <div className="flex items-start gap-4 py-4 px-4 border-b border-border last:border-0 group">
      {/* Avatar */}
      <div className="hidden sm:block flex-shrink-0">
        <Avatar className="h-10 w-10 bg-muted">
          {avatarUrl ? (
            <AvatarImage src={avatarUrl} alt={actor?.username || 'User'} />
          ) : null}
          <AvatarFallback className="bg-muted text-muted-foreground">
            {actor?.username?.charAt(0).toUpperCase() || 'S'}
          </AvatarFallback>
        </Avatar>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header: username — event [icons] */}
        <div className="flex items-center flex-wrap gap-x-1 text-foreground">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="font-medium cursor-default">
                  {actor?.username || 'System'}
                </span>
              </TooltipTrigger>
              <TooltipContent>{actor?.email || 'System User'}</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <span className="text-muted-foreground">&mdash;</span>

          <Link
            href={`?event=${encodeURIComponent(activity.event)}`}
            className="transition-colors duration-75 active:text-cyan-400 hover:text-cyan-400"
          >
            {activity.event}
          </Link>

          {/* Icons */}
          {(activity.isApi || activity.event.startsWith('server:sftp.')) && (
            <div className="flex items-center gap-1 ml-1 text-muted-foreground">
              {activity.isApi && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Terminal className="h-4 w-4 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>Using API Key</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {activity.event.startsWith('server:sftp.') && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <FolderOpen className="h-4 w-4 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>Using SFTP</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}

              {children}
            </div>
          )}
        </div>

        {/* Description */}
        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
          {description}
        </p>

        {/* Footer: IP | timestamp */}
        <div className="mt-1 flex items-center text-sm text-muted-foreground">
          {activity.ip && (
            <>
              <span>{activity.ip}</span>
              <span className="mx-1.5">|</span>
            </>
          )}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="cursor-default">{timeAgo}</span>
              </TooltipTrigger>
              <TooltipContent side="right">{formattedTimestamp}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Metadata button */}
      {activity.hasAdditionalMetadata && (
        <div className="flex-shrink-0 self-center">
          <ActivityLogMetaDialog properties={activity.properties} />
        </div>
      )}
    </div>
  )
}
