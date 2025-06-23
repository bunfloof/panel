'use client'

import { useEffect, useState, useCallback, Suspense } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { AlertCircle, X } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import ActivityLogEntry from './components/ActivityLogEntry'
import { ActivityLog } from '@/api/account/activity'
import axios from 'axios'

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

// Helper function to transform activity logs with proper null checks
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

function ActivityPageContent() {
  const searchParams = useSearchParams()
  const eventFilter = searchParams?.get('event')
  const ipFilter = searchParams?.get('ip')
  const pageParam = searchParams?.get('page')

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

  const [page, setPage] = useState(pageParam ? parseInt(pageParam) : 1)
  const [filters, setFilters] = useState({
    event: eventFilter || undefined,
    ip: ipFilter || undefined,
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

      if (filters.ip) {
        queryParams.append('filter[ip]', filters.ip)
      }

      const { data } = await axios.get<ActivityLogsResponse>(
        `/api/client/account/activity?${queryParams.toString()}`
      )

      // Transform the data using our safe transformation function
      const transformedItems = (data.data || []).map(transformActivityLog)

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
  }, [page, filters])

  // Fetch when component mounts or when filters/page change
  useEffect(() => {
    fetchActivityLogs()
  }, [page, filters, fetchActivityLogs])

  // Update filters when search params change
  useEffect(() => {
    setFilters({
      event: eventFilter || undefined,
      ip: ipFilter || undefined,
    })

    if (pageParam) {
      setPage(parseInt(pageParam))
    } else {
      setPage(1)
    }
  }, [eventFilter, ipFilter, pageParam])

  const clearFilters = () => {
    setFilters({
      event: undefined,
      ip: undefined,
    })
    setPage(1)
  }

  const hasFilters = !!(filters.event || filters.ip)

  const handlePageChange = (newPage: number) => {
    setPage(newPage)
  }

  return (
    <div className="container mx-auto">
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
        <div className="bg-primary-foreground border rounded-lg">
          <div className="p-6 text-center py-16 text-muted-foreground">
            <p>No activity logs found for your account.</p>
          </div>
        </div>
      ) : (
        <div className="bg-primary-foreground border rounded-lg overflow-hidden">
          <div className="bg-muted/20 px-4 py-3 border-b">
            <h2 className="font-medium">Activity History</h2>
          </div>
          <div className="divide-y">
            {activities.map((activity) => (
              <ActivityLogEntry key={activity.id} activity={activity} />
            ))}
          </div>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex justify-center mt-6">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(pagination.currentPage - 1)}
              disabled={pagination.currentPage <= 1}
            >
              Previous
            </Button>

            <div className="flex items-center gap-1">
              {pagination.currentPage > 1 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(1)}
                  >
                    1
                  </Button>

                  {pagination.currentPage > 3 && (
                    <span className="text-muted-foreground">...</span>
                  )}

                  {pagination.currentPage > 2 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        handlePageChange(pagination.currentPage - 1)
                      }
                    >
                      {pagination.currentPage - 1}
                    </Button>
                  )}
                </>
              )}

              <Button variant="default" size="sm">
                {pagination.currentPage}
              </Button>

              {pagination.currentPage < pagination.totalPages && (
                <>
                  {pagination.currentPage < pagination.totalPages - 1 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        handlePageChange(pagination.currentPage + 1)
                      }
                    >
                      {pagination.currentPage + 1}
                    </Button>
                  )}

                  {pagination.currentPage < pagination.totalPages - 2 && (
                    <span className="text-muted-foreground">...</span>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.totalPages)}
                  >
                    {pagination.totalPages}
                  </Button>
                </>
              )}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(pagination.currentPage + 1)}
              disabled={pagination.currentPage >= pagination.totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function LoadingFallback() {
  return (
    <div className="container mx-auto">
      <div className="flex justify-center items-center py-20">
        <Spinner className="w-8 h-8" />
      </div>
    </div>
  )
}

export default function AccountActivityPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <ActivityPageContent />
    </Suspense>
  )
}
