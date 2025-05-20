import { ActivityLog } from '@/api/server/activity'
import { Avatar } from '@/components/ui/avatar'
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider, 
  TooltipTrigger 
} from '@/components/ui/tooltip'
import { format, formatDistanceToNowStrict } from 'date-fns'
import Link from 'next/link'
import { Terminal, FolderOpen } from 'lucide-react'
import ActivityLogMetaDialog from './ActivityLogMetaDialog'

interface ActivityLogEntryProps {
  activity: ActivityLog
}

export default function ActivityLogEntry({ activity }: ActivityLogEntryProps) {
  const actor = activity.relationships?.actor
  const formattedTimestamp = format(activity.timestamp, 'MMM d, yyyy H:mm:ss')
  const timeAgo = formatDistanceToNowStrict(activity.timestamp, { addSuffix: true })
  
  return (
    <div className="px-4 py-3 bg-background hover:bg-muted/30 transition-colors">
      <div className="flex items-start gap-4 overflow-x-hidden">
        {/* Avatar */}
        <div className="hidden sm:block flex-shrink-0">
          <Avatar className="h-10 w-10">
            <div className="bg-primary/10 h-full w-full flex items-center justify-center text-primary text-sm font-medium uppercase">
              {actor?.username?.charAt(0) || 'S'}
            </div>
          </Avatar>
        </div>
        
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center flex-wrap gap-2 mb-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="font-medium truncate">{actor?.username || 'System'}</span>
                </TooltipTrigger>
                <TooltipContent>
                  {actor?.email || 'System User'}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            
            <span className="text-muted-foreground">—</span>
            
            <span className="flex items-center gap-1.5 text-primary hover:text-primary/80 transition-colors truncate">
              <Link href={`?event=${encodeURIComponent(activity.event)}`}>
                {activity.event}
              </Link>
              
              {/* Icons moved here, right after event name */}
              {activity.isApi && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>Using API Key</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              
              {activity.event.startsWith('server:sftp.') && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>Using SFTP</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </span>
          </div>
          
          {/* Description */}
          <p className="text-muted-foreground text-sm mb-2 truncate">
            {activity.description || `${activity.event} event`}
          </p>
          
          {/* Footer */}
          <div className="flex items-center text-xs text-muted-foreground gap-2">
            {activity.ip && (
              <>
                <span className="text-muted-foreground/80">{activity.ip}</span>
                <span>•</span>
              </>
            )}
            
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>{timeAgo}</span>
                </TooltipTrigger>
                <TooltipContent>{formattedTimestamp}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
        
        {/* Metadata button */}
        <div className="flex-shrink-0">
          {activity.hasAdditionalMetadata && (
            <ActivityLogMetaDialog properties={activity.properties} />
          )}
        </div>
      </div>
    </div>
  )
} 