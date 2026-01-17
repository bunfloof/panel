'use client'

import { useState, useEffect } from 'react'
import { ActivityLog } from '@/api/server/activity'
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
import {
  getIPLocation,
  formatLocation,
  IPGeoData,
  SYSTEM_USER_IP,
  SYSTEM_USER_LOCATION,
} from '@/lib/ipGeoLocation'
import 'flag-icons/css/flag-icons.min.css'

// Country flag component using flag-icons
function CountryFlag({ countryCode }: { countryCode: string }) {
  if (!countryCode || countryCode.length !== 2) return null

  return (
    <span
      className={`fi fi-${countryCode.toLowerCase()} inline-block ml-1.5 rounded-md`}
      style={{ fontSize: '1em' }}
      aria-label={countryCode}
    />
  )
}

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

  // Determine if this is a system user
  const isSystemUser = actor?.username === 'bun' || actor?.username === 'adm'

  // Get avatar URL - system users and missing usernames use fallback image
  const avatarUrl =
    isSystemUser || !actor?.username
      ? '/app/images/418376.png'
      : actor?.email
      ? getGravatarUrl(actor.email, 64, 'identicon')
      : null
  const displayIP = activity.ip || (isSystemUser ? SYSTEM_USER_IP : null)

  // State for IP location
  const [geoData, setGeoData] = useState<IPGeoData | null>(null)
  const [loadingGeo, setLoadingGeo] = useState(false)

  useEffect(() => {
    if (!displayIP) return

    // For system users without an IP, use the hardcoded location
    if (!activity.ip && isSystemUser) {
      setGeoData(SYSTEM_USER_LOCATION)
      return
    }

    let cancelled = false
    setLoadingGeo(true)

    getIPLocation(displayIP).then((data) => {
      if (!cancelled) {
        setGeoData(data)
        setLoadingGeo(false)
      }
    })

    return () => {
      cancelled = true
    }
  }, [displayIP, activity.ip, isSystemUser])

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
                  {actor?.username === 'adm' || actor?.username === 'bun'
                    ? 'System'
                    : actor?.username || 'System'}
                </span>
              </TooltipTrigger>
              <TooltipContent>
                {actor?.email === 'bun@foxomy.com' ||
                actor?.email === 'bun@furwebpanel.foxomy.com'
                  ? 'System User'
                  : actor?.email || 'System User'}
              </TooltipContent>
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

        {/* Footer: IP | location | timestamp */}
        <div className="mt-1 flex items-center text-sm text-muted-foreground">
          {displayIP && (
            <>
              <span>{displayIP}</span>
              {geoData && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="flex items-center">
                    {formatLocation(geoData)}
                    <CountryFlag countryCode={geoData.country} />
                  </span>
                </>
              )}
              {loadingGeo && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="text-muted-foreground/50">...</span>
                </>
              )}
              <span className="mx-1.5">·</span>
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
