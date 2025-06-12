import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { FeatureLimits } from '@/api/server/types'
import { useSubdomainStore } from './subdomainStore'
import { useExtendedServerStore } from './extendedServerStore'

// Define server types
export type ServerStatus =
  | 'offline'
  | 'starting'
  | 'running'
  | 'stopping'
  | 'restoring_backup'
  | null
export type PowerAction = 'start' | 'stop' | 'restart' | 'kill'

export interface Allocation {
  id: number
  ip: string
  ip_alias: string | null
  port: number
  notes: string | null
  is_default: boolean
}

export interface SftpDetails {
  ip: string
  port: number
}

export interface ServerInfo {
  id: string
  internalId?: number | string
  uuid: string
  name: string
  description: string
  isInstalling: boolean
  isTransferring: boolean
  isNodeUnderMaintenance: boolean
  featureLimits?: FeatureLimits
  node: string
  sftpDetails: SftpDetails
  allocations?: Allocation[]
  limits?: {
    memory: number // in MB
    cpu: number // percentage
    disk: number // in MB
  }
  dockerImage?: string
  // Add other server properties as needed
}

export interface ServerState {
  // Server data
  server: ServerInfo | null
  loading: boolean
  error: string | null
  status: ServerStatus
  previousStatus: ServerStatus
  permissions: string[]

  // Server state helpers
  isConnected: boolean
  inConflictState: boolean

  // Actions
  fetchServer: (serverId: string) => Promise<ServerInfo | null>
  setServer: (server: ServerInfo) => void
  setStatus: (status: ServerStatus) => void
  setPermissions: (permissions: string[]) => void
  setError: (error: string | null) => void
  setLoading: (loading: boolean) => void
  setConnected: (connected: boolean) => void
  updateConflictState: () => void
  reset: () => void
}

// Function to compute conflict state
const computeConflictState = (
  server: ServerInfo | null,
  status: ServerStatus
): boolean => {
  if (!server) return false

  // Check for any states that would render the server inaccessible
  return (
    status === 'restoring_backup' ||
    server.isInstalling ||
    server.isTransferring ||
    server.isNodeUnderMaintenance
  )
}

// Create the store
export const useServerStore = create<ServerState>()(
  devtools(
    (set, get) => ({
      // Initial state
      server: null,
      loading: true,
      error: null,
      status: null,
      previousStatus: null,
      permissions: [],
      isConnected: false,
      inConflictState: false,

      // Helper function to update conflict state
      updateConflictState: () => {
        const { server, status } = get()
        const inConflictState = computeConflictState(server, status)

        console.log('[DEBUG] Computing inConflictState:', {
          status,
          isInstalling: server?.isInstalling,
          isTransferring: server?.isTransferring,
          inConflictState,
        })

        set({ inConflictState })
      },

      // Actions
      fetchServer: async (serverId: string) => {
        set({ loading: true, error: null })

        // Clear related stores immediately when switching servers
        const subdomainStore = useSubdomainStore.getState()
        const extendedServerStore = useExtendedServerStore.getState()
        subdomainStore.reset()
        extendedServerStore.reset()

        try {
          console.log('[DEBUG] Fetching server info for:', serverId)
          const res = await fetch(`/api/client/servers/${serverId}`, {
            credentials: 'include',
            cache: 'no-store',
          })

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            const errorMessage =
              errorData.error || `Failed to fetch server details: ${res.status}`
            throw new Error(errorMessage)
          }

          const data = await res.json()
          console.log('[DEBUG] Server data received (raw):', data)
          console.log('[DEBUG] Server attributes:', data.attributes)

          // Extract allocations if available
          let allocations: Allocation[] = []
          if (data.attributes.relationships?.allocations?.data) {
            allocations = data.attributes.relationships.allocations.data.map(
              (item: any) => ({
                id: item.attributes.id,
                ip: item.attributes.ip,
                ip_alias: item.attributes.ip_alias,
                port: item.attributes.port,
                notes: item.attributes.notes,
                is_default: item.attributes.is_default,
              })
            )
          }

          const serverInfo: ServerInfo = {
            id: data.attributes.identifier,
            internalId: data.attributes.internal_id,
            uuid: data.attributes.uuid,
            name: data.attributes.name,
            description: data.attributes.description,
            isInstalling: data.attributes.is_installing,
            isTransferring: data.attributes.is_transferring,
            isNodeUnderMaintenance: data.attributes.is_node_under_maintenance,
            featureLimits: data.attributes.feature_limits,
            node: data.attributes.node || 'Unknown',
            sftpDetails: {
              ip: data.attributes.sftp_details?.ip || 'localhost',
              port: data.attributes.sftp_details?.port || 2022,
            },
            allocations: allocations,
            limits: data.attributes.limits,
            dockerImage: data.attributes.docker_image,
          }

          console.log('[DEBUG] Parsed server info:', serverInfo)

          set({ server: serverInfo, error: null, loading: false })

          // Update conflict state after server update
          get().updateConflictState()

          // Fetch extended server data and subdomain asynchronously without blocking
          if (serverInfo.internalId) {
            // Fetch extended server data first, then subdomain
            extendedServerStore.fetchExtendedServer(serverInfo.internalId)

            // Clean up orphaned subdomains before fetching new ones
            if (serverInfo.allocations && serverInfo.allocations.length > 0) {
              // Cleanup will set loading state, then we call fetchSubdomain after
              subdomainStore
                .cleanupOrphanedSubdomains(
                  serverInfo.uuid,
                  serverInfo.allocations
                )
                .then(() => {
                  // After cleanup is complete, fetch subdomain (won't duplicate loading state)
                  return subdomainStore.fetchSubdomain(serverInfo.uuid)
                })
                .catch((error) => {
                  console.error(
                    '[ERROR] Subdomain cleanup failed, proceeding with fetch anyway:',
                    error
                  )
                  // Still try to fetch subdomain even if cleanup fails
                  return subdomainStore.fetchSubdomain(serverInfo.uuid)
                })
            } else {
              // No allocations available, just fetch normally
              subdomainStore.fetchSubdomain(serverInfo.uuid)
            }
          }

          return serverInfo
        } catch (err: any) {
          console.error('[ERROR] Failed to fetch server:', err)
          set({
            error: err?.message || 'Failed to load server information',
            loading: false,
          })
          return null
        }
      },

      setServer: (server: ServerInfo) => {
        set({ server })
        get().updateConflictState()
      },

      setStatus: (status: ServerStatus) => {
        const currentStatus = get().status
        const server = get().server

        console.log(
          '[DEBUG] Status changing from',
          currentStatus,
          'to',
          status,
          'server state:',
          {
            isInstalling: server?.isInstalling,
            isTransferring: server?.isTransferring,
          }
        )

        // Save previous status before updating
        set({ previousStatus: currentStatus, status })

        // Update conflict state
        get().updateConflictState()

        // Special handling for status changes - WITH OPTIMIZATION
        if (server?.uuid) {
          // Use a flag to track if we've already initiated a refresh
          let refreshInitiated = false

          // If server was in restoring_backup and status changes to anything else
          // Only refresh if we haven't already
          if (
            !refreshInitiated &&
            currentStatus === 'restoring_backup' &&
            status !== 'restoring_backup'
          ) {
            console.log(
              '[DEBUG] Server was restoring backup and now has different status, refreshing data'
            )
            get().fetchServer(server.uuid)
          }
        }
      },

      setPermissions: (permissions: string[]) => set({ permissions }),
      setError: (error: string | null) => set({ error }),
      setLoading: (loading: boolean) => set({ loading }),
      setConnected: (connected: boolean) => set({ isConnected: connected }),
      reset: () => {
        set({
          server: null,
          loading: false,
          error: null,
          status: null,
          previousStatus: null,
          permissions: [],
          isConnected: false,
          inConflictState: false,
        })

        // Also reset related stores
        const subdomainStore = useSubdomainStore.getState()
        const extendedServerStore = useExtendedServerStore.getState()
        subdomainStore.reset()
        extendedServerStore.reset()
      },
    }),
    { name: 'server-store' }
  )
)
