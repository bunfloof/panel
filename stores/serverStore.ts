import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

// Define server types
export type ServerStatus = 'offline' | 'starting' | 'running' | 'stopping' | null
export type PowerAction = 'start' | 'stop' | 'restart' | 'kill'

export interface ServerInfo {
  uuid: string
  name: string
  description: string
  isInstalling: boolean
  isTransferring: boolean
  isNodeUnderMaintenance: boolean
  // Add other server properties as needed
}

export interface ServerState {
  // Server data
  server: ServerInfo | null
  loading: boolean
  error: string | null
  status: ServerStatus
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
  reset: () => void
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
      permissions: [],
      isConnected: false,
      
      // Computed state
      get inConflictState() {
        const server = get().server
        if (!server) return false
        return get().status !== null || server.isTransferring || server.isNodeUnderMaintenance
      },
      
      // Actions
      fetchServer: async (serverId: string) => {
        set({ loading: true, error: null })
        
        try {
          const res = await fetch(
            `https://panel.furweb.com/api/client/servers/${serverId}`,
            {
              credentials: 'include',
              cache: 'no-store',
            }
          )
          
          if (!res.ok) throw new Error('Failed to fetch server details')
          
          const data = await res.json()
          
          const serverInfo: ServerInfo = {
            uuid: data.attributes.uuid,
            name: data.attributes.name,
            description: data.attributes.description,
            isInstalling: data.attributes.is_installing,
            isTransferring: data.attributes.is_transferring,
            isNodeUnderMaintenance: data.attributes.is_node_under_maintenance,
          }
          
          set({ 
            server: serverInfo,
            error: null,
            loading: false,
          })
          
          return serverInfo
        } catch (err: any) {
          console.error(err)
          set({ 
            error: err?.message || 'Failed to load server information',
            loading: false,
          })
          return null
        }
      },
      
      setServer: (server: ServerInfo) => set({ server }),
      setStatus: (status: ServerStatus) => set({ status }),
      setPermissions: (permissions: string[]) => set({ permissions }),
      setError: (error: string | null) => set({ error }),
      setLoading: (loading: boolean) => set({ loading }),
      setConnected: (connected: boolean) => set({ isConnected: connected }),
      reset: () => set({ 
        server: null,
        loading: true,
        error: null,
        status: null,
        permissions: [],
        isConnected: false,
      }),
    }),
    { name: 'server-store' }
  )
)
