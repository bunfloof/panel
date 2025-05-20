import useSWR, { SWRConfiguration, SWRResponse } from 'swr'
import { AxiosError } from 'axios'
import http, {
  PaginatedResult,
  QueryBuilderParams,
  withQueryBuilderParams,
} from '@/api/http'
import { useServerStore } from '@/stores/serverStore'

// Base Model type definition
export interface Model<Relations extends string = never> {
  id: string | number
  createdAt: Date
  updatedAt: Date
  relationships?: Record<Relations, any>
}

// User type definition
export interface User extends Model {
  uuid: string
  username: string
  email: string
  image: string
  twoFactorEnabled: boolean
  permissions?: string[]
  can?: (permission: string) => boolean
}

// ActivityLog type definition based on Pterodactyl models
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

const useActivityLogs = (
  filters?: ActivityLogFilters,
  config?: SWRConfiguration<PaginatedResult<ActivityLog>, AxiosError>
): SWRResponse<PaginatedResult<ActivityLog>, AxiosError> => {
  // Get the server UUID directly from the store - matching the original implementation
  const server = useServerStore((state) => state.server)

  // Create a key only if we have filters and a server with uuid
  const key = server?.uuid ? ['activity', JSON.stringify(filters || {})] : null

  return useSWR<PaginatedResult<ActivityLog>>(
    key,
    async () => {
      if (!server?.uuid) {
        throw new Error('Server UUID is not available')
      }

      const { data } = await http.get(
        `/api/client/servers/${server.uuid}/activity`,
        {
          params: {
            ...withQueryBuilderParams(filters),
            include: ['actor'],
          },
        }
      )

      return toPaginatedSet(data, toActivityLog)
    },
    { revalidateOnMount: false, ...(config || {}) }
  )
}

export { useActivityLogs }
