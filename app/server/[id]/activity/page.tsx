'use client'

import { useEffect, useState, useCallback } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { useSearchParams } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import { AlertCircle, X } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import ActivityLogEntry from './components/ActivityLogEntry'
import { Pagination } from './components/Pagination'
import axios from 'axios'
import { ActivityLog } from '@/api/server/activity'

interface ActivityLogResponse {
  attributes: {
    id: string
    batch: string
    event: string
    ip: string
    description: string
    properties: Record<string, unknown>
    has_additional_metadata: boolean
    is_api: boolean
    timestamp: string
    relationships?: {
      actor?: {
        attributes?: {
          uuid: string
          username: string
          email: string
          image: string
          '2fa_enabled': boolean
          created_at: string
          updated_at: string
        }
      }
    }
  }
}

interface ActivityLogsResponse {
  data: ActivityLogResponse[]
  meta: {
    pagination: {
      total: number
      count: number
      per_page: number
      current_page: number
      total_pages: number
    }
  }
}

// Helper function to transform activity logs
const transformActivityLog = (data: ActivityLogResponse): ActivityLog => ({
  id: data.attributes.id,
  batch: data.attributes.batch,
  event: data.attributes.event,
  ip: data.attributes.ip,
  description: data.attributes.description,
  properties: data.attributes.properties || {},
  hasAdditionalMetadata: !!data.attributes.has_additional_metadata,
  isApi: !!data.attributes.is_api,
  timestamp: new Date(data.attributes.timestamp),
  relationships: {
    actor: data.attributes.relationships?.actor?.attributes
      ? {
          id: data.attributes.relationships.actor.attributes.uuid,
          uuid: data.attributes.relationships.actor.attributes.uuid,
          username: data.attributes.relationships.actor.attributes.username,
          email: data.attributes.relationships.actor.attributes.email,
          image: data.attributes.relationships.actor.attributes.image,
          twoFactorEnabled:
            !!data.attributes.relationships.actor.attributes['2fa_enabled'],
          createdAt: new Date(
            data.attributes.relationships.actor.attributes.created_at
          ),
          updatedAt: new Date(
            data.attributes.relationships.actor.attributes.created_at
          ),
        }
      : null,
  },
})

export default function ActivityPage() {
  const { server } = useServerStore()
  const serverId = server?.uuid as string
  const searchParams = useSearchParams()
  const eventFilter = searchParams?.get('event')

  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [pagination, setPagination] = useState({
    total: 0,
    count: 0,
    perPage: 25,
    currentPage: 1,
    totalPages: 1,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    event: eventFilter || undefined,
  })

  // Fetch activity logs directly
  const fetchActivityLogs = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      // Build query parameters
      const queryParams = new URLSearchParams()
      queryParams.append('sort', '-timestamp')
      queryParams.append('page', page.toString())
      queryParams.append('include[]', 'actor')

      if (filters.event) {
        queryParams.append('filter[event]', filters.event)
      }

      const { data } = await axios.get<ActivityLogsResponse>(
        `/api/client/servers/${serverId}/activity?${queryParams.toString()}`
      )

      // Transform the data
      const transformedItems = data.data.map(transformActivityLog)

      setActivities(transformedItems)
      setPagination({
        total: data.meta.pagination.total,
        count: data.meta.pagination.count,
        perPage: data.meta.pagination.per_page,
        currentPage: data.meta.pagination.current_page,
        totalPages: data.meta.pagination.total_pages,
      })
    } catch (err: unknown) {
      console.error('Failed to fetch activity logs:', err)
      const error = err as Error
      setError(error?.message || 'Failed to load activity logs')
    } finally {
      setIsLoading(false)
    }
  }, [serverId, page, filters])

  // Fetch when component mounts or when filters/page change
  useEffect(() => {
    fetchActivityLogs()
  }, [fetchActivityLogs])

  // Update filters when search params change
  useEffect(() => {
    setFilters({
      event: eventFilter || undefined,
    })
  }, [eventFilter])

  const clearFilters = () => {
    setFilters({
      event: undefined,
    })
    // You would normally update URL here with router.push
  }

  const hasFilters = !!filters.event

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Activity Logs</h1>
      <div className="flex justify-between items-center">
        {hasFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            className="gap-2"
          >
            Clear Filters
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <Spinner className="w-8 h-8" />
        </div>
      ) : !activities.length ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>No activity logs available for this server.</p>
        </div>
      ) : (
        <div className="rounded-md border mb-6 overflow-hidden">
          <div className="bg-muted/50 px-4 py-3 text-sm font-medium">
            Activity History
          </div>
          <div className="divide-y">
            {activities.map((activity) => (
              <ActivityLogEntry key={activity.id} activity={activity} />
            ))}
          </div>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <Pagination
          totalPages={pagination.totalPages}
          currentPage={pagination.currentPage}
          onPageChange={(newPage) => setPage(newPage)}
        />
      )}
    </div>
  )
}
