'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { useSearchParams } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import { AlertCircle, X, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import ActivityLogEntry from './components/ActivityLogEntry'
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
            data.attributes.relationships.actor.attributes.updated_at
          ),
        }
      : null,
  },
})

interface PaginationData {
  total: number
  count: number
  perPage: number
  currentPage: number
  totalPages: number
}

interface PaginationFooterProps {
  pagination: PaginationData
  onPageSelect: (page: number) => void
}

function PaginationFooter({ pagination, onPageSelect }: PaginationFooterProps) {
  const start = (pagination.currentPage - 1) * pagination.perPage
  const end = start + pagination.count

  const { currentPage: current, totalPages: total } = pagination

  // Calculate previous and next page numbers (up to 2 each)
  const pages = { previous: [] as number[], next: [] as number[] }
  for (let i = 1; i <= 2; i++) {
    if (current - i >= 1) {
      pages.previous.push(current - i)
    }
    if (current + i <= total) {
      pages.next.push(current + i)
    }
  }

  if (pagination.total === 0) {
    return null
  }

  return (
    <div className="flex items-center justify-between mt-4">
      <p className="text-sm text-muted-foreground">
        Showing&nbsp;
        <span className="font-semibold text-foreground">
          {Math.max(start + 1, Math.min(pagination.total, 1))}
        </span>
        &nbsp;to&nbsp;
        <span className="font-semibold text-foreground">{end}</span> of&nbsp;
        <span className="font-semibold text-foreground">
          {pagination.total}
        </span>{' '}
        results.
      </p>
      {pagination.totalPages > 1 && (
        <div className="flex space-x-1">
          {/* First page button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPageSelect(1)}
            disabled={pages.previous.length !== 2}
            className="h-8 w-8 p-0"
          >
            <ChevronsLeft className="w-4 h-4" />
          </Button>

          {/* Previous pages */}
          {pages.previous.reverse().map((value) => (
            <Button
              key={`previous-${value}`}
              variant="ghost"
              size="sm"
              onClick={() => onPageSelect(value)}
              className="h-8 w-8 p-0"
            >
              {value}
            </Button>
          ))}

          {/* Current page */}
          <Button variant="default" size="sm" className="h-8 w-8 p-0">
            {current}
          </Button>

          {/* Next pages */}
          {pages.next.map((value) => (
            <Button
              key={`next-${value}`}
              variant="ghost"
              size="sm"
              onClick={() => onPageSelect(value)}
              className="h-8 w-8 p-0"
            >
              {value}
            </Button>
          ))}

          {/* Last page button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPageSelect(total)}
            disabled={pages.next.length !== 2}
            className="h-8 w-8 p-0"
          >
            <ChevronsRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  )
}

function ActivityPageContent() {
  const { server } = useServerStore()
  const serverId = server?.uuid as string
  const searchParams = useSearchParams()
  const eventFilter = searchParams?.get('event')

  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [pagination, setPagination] = useState<PaginationData>({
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
    if (serverId) {
      fetchActivityLogs()
    }
  }, [fetchActivityLogs, serverId])

  // Update filters when search params change
  useEffect(() => {
    setFilters({
      event: eventFilter || undefined,
    })
    setPage(1) // Reset to first page when filters change
  }, [eventFilter])

  const clearFilters = () => {
    setFilters({
      event: undefined,
    })
    setPage(1)
    // Clear the URL params by navigating to the base URL
    window.history.replaceState(null, '', window.location.pathname)
  }

  const hasFilters = !!filters.event

  return (
    <div className="p-4 max-w-5xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Activity</h1>

      {/* Clear filters button - positioned on the right like Pterodactyl */}
      {hasFilters && (
        <div className="flex justify-end mb-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="gap-2"
          >
            Clear Filters
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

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
        <p className="text-sm text-center text-muted-foreground py-8">
          No activity logs available for this server.
        </p>
      ) : (
        <div className="bg-card rounded-lg border overflow-hidden">
          {activities.map((activity) => (
            <ActivityLogEntry key={activity.id} activity={activity} />
          ))}
        </div>
      )}

      {/* Pagination footer - Pterodactyl style */}
      <PaginationFooter
        pagination={pagination}
        onPageSelect={(newPage) => setPage(newPage)}
      />
    </div>
  )
}

function LoadingFallback() {
  return (
    <div className="flex justify-center items-center py-20">
      <Spinner className="w-8 h-8" />
    </div>
  )
}

export default function ActivityPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <ActivityPageContent />
    </Suspense>
  )
}
