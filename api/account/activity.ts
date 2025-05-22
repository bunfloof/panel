import useSWR, { SWRConfiguration, SWRResponse } from 'swr'
import { AxiosError } from 'axios'
import http, {
  PaginatedResult,
  QueryBuilderParams,
  withQueryBuilderParams,
} from '@/api/http'

// User type definition
export interface User {
  id: string | number
  uuid: string
  username: string
  email: string
  image: string
  twoFactorEnabled: boolean
  createdAt: Date
  updatedAt: Date
  permissions?: string[]
}

// ActivityLog type definition
export interface ActivityLog {
  id: string
  batch: string | null
  event: string
  ip: string | null
  isApi: boolean
  description: string | null
  properties: Record<string, string | unknown>
  hasAdditionalMetadata: boolean
  timestamp: Date
  relationships: {
    actor: User | null
  }
}

// Transformer for ActivityLog
export const toActivityLog = (data: any): ActivityLog => ({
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
    actor: data.attributes.relationships?.actor
      ? {
          id: data.attributes.relationships.actor.attributes.uuid,
          uuid: data.attributes.relationships.actor.attributes.uuid,
          username: data.attributes.relationships.actor.attributes.username,
          email: data.attributes.relationships.actor.attributes.email,
          image: data.attributes.relationships.actor.attributes.image,
          twoFactorEnabled:
            data.attributes.relationships.actor.attributes['2fa_enabled'] ||
            false,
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

// Helper to transform paginated response
export const toPaginatedSet = <T>(
  data: any,
  transformer: (data: any) => T
): PaginatedResult<T> => {
  return {
    items: (data.data || []).map(transformer),
    pagination: {
      total: data.meta.pagination.total,
      count: data.meta.pagination.count,
      perPage: data.meta.pagination.per_page,
      currentPage: data.meta.pagination.current_page,
      totalPages: data.meta.pagination.total_pages,
    },
  }
}

export type ActivityLogFilters = QueryBuilderParams<'ip' | 'event', 'timestamp'>

const useFilteredObject = (obj: Record<string, any>) => {
  return Object.fromEntries(
    Object.entries(obj).filter(([_, v]) => v !== undefined && v !== null)
  )
}

const useUserSWRKey = (parts: (string | number | null | undefined)[]) => {
  const filteredParts = parts.filter(
    (part) => part !== undefined && part !== null
  )
  return filteredParts.length ? filteredParts : null
}

const useActivityLogs = (
  filters?: ActivityLogFilters,
  config?: SWRConfiguration<PaginatedResult<ActivityLog>, AxiosError>
): SWRResponse<PaginatedResult<ActivityLog>, AxiosError> => {
  const key = useUserSWRKey([
    'account',
    'activity',
    JSON.stringify(useFilteredObject(filters || {})),
  ])

  return useSWR<PaginatedResult<ActivityLog>>(
    key,
    async () => {
      const { data } = await http.get('/api/client/account/activity', {
        params: {
          ...withQueryBuilderParams(filters),
          include: ['actor'],
        },
      })

      return toPaginatedSet(data, toActivityLog)
    },
    { revalidateOnMount: false, ...(config || {}) }
  )
}

export { useActivityLogs }
