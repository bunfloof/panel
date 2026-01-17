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
  // If status is restoring_backup, always show conflict
  if (status === 'restoring_backup') {
    return true
  }

  if (!server) return false

  // Check for any states that would render the server inaccessible
  return (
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
          const res = await fetch(`/api/client/servers/${serverId}`, {
            credentials: 'include',
            cache: 'no-store',
          })

          // Handle 409 Conflict - server is in a conflict state
          if (res.status === 409) {
            const currentServer = get().server
            set({
              server: currentServer
                ? { ...currentServer, isInstalling: true }
                : null,
              status: 'restoring_backup',
              loading: false,
              error: null,
              inConflictState: true,
            })
            return currentServer
          }

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            const errorMessage =
              errorData.error ||
              errorData.errors?.[0]?.detail ||
              `Failed to fetch server details: ${res.status}`
            throw new Error(errorMessage)
          }

          const data = await res.json()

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

          // Check server status from API - can be 'installing', 'suspended', 'restoring_backup', etc.
          const serverStatus = data.attributes.status

          const serverInfo: ServerInfo = {
            id: data.attributes.identifier,
            internalId: data.attributes.internal_id,
            uuid: data.attributes.uuid,
            name: data.attributes.name,
            description: data.attributes.description,
            // Mark as installing if status indicates a conflict state
            isInstalling:
              data.attributes.is_installing ||
              serverStatus === 'installing' ||
              serverStatus === 'restoring_backup',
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

          // Handle conflict statuses from API
          if (serverStatus === 'restoring_backup') {
            set({
              server: serverInfo,
              error: null,
              loading: false,
              status: 'restoring_backup',
              inConflictState: true,
            })
            return serverInfo
          }

          // Handle other conflict statuses
          const conflictStatuses = [
            'installing',
            'install_failed',
            'reinstall_failed',
            'suspended',
          ]
          if (serverStatus && conflictStatuses.includes(serverStatus)) {
            set({
              server: serverInfo,
              error: null,
              loading: false,
              inConflictState: true,
            })
            return serverInfo
          }

          // Clear restoring_backup status if it was set from a previous conflict
          // The actual live status will be set by WebSocket
          const currentStatus = get().status
          const newStatus = currentStatus === 'restoring_backup' ? null : currentStatus
          
          set({ server: serverInfo, error: null, loading: false, status: newStatus, inConflictState: false })

          // Fetch extended server data and subdomain asynchronously
          if (serverInfo.internalId) {
            extendedServerStore.fetchExtendedServer(serverInfo.internalId)

            if (serverInfo.allocations && serverInfo.allocations.length > 0) {
              subdomainStore
                .cleanupOrphanedSubdomains(
                  serverInfo.uuid,
                  serverInfo.allocations
                )
                .then(() => subdomainStore.fetchSubdomain(serverInfo.uuid))
                .catch(() => subdomainStore.fetchSubdomain(serverInfo.uuid))
            } else {
              subdomainStore.fetchSubdomain(serverInfo.uuid)
            }
          }

          return serverInfo
        } catch (err: any) {
          const errorMessage =
            err?.message || 'Failed to load server information'

          // Check if this is a 409 conflict error
          const is409Error =
            errorMessage.includes('409') ||
            err?.response?.status === 409 ||
            err?.status === 409

          if (is409Error) {
            set({
              status: 'restoring_backup',
              loading: false,
              error: null,
              inConflictState: true,
            })
            return get().server
          }

          set({ error: errorMessage, loading: false })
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

        set({ previousStatus: currentStatus, status })
        get().updateConflictState()

        // If transitioning out of restoring_backup, refresh server data
        if (
          server?.uuid &&
          currentStatus === 'restoring_backup' &&
          status !== 'restoring_backup'
        ) {
          get().fetchServer(server.uuid)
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

        const subdomainStore = useSubdomainStore.getState()
        const extendedServerStore = useExtendedServerStore.getState()
        subdomainStore.reset()
        extendedServerStore.reset()
      },
    }),
    { name: 'server-store' }
  )
)
