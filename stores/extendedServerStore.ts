import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import getServer from '@/api/v1/application/getServer'
import { useUserStore } from './userStore'
import { autoSubdomainConfig } from '@/config/autoSubdomain'

interface ExtendedServerInfo {
  id: number
  nestId: number
  eggId: number
  externalId: string
  suspended: boolean
  // Add more application-side properties as needed in the future
}

interface ExtendedServerState {
  // State
  extendedServer: ExtendedServerInfo | null
  loading: boolean
  error: string | null

  // Actions
  fetchExtendedServer: (serverInternalId: number | string) => Promise<void>
  setExtendedServer: (server: ExtendedServerInfo) => void
  isMinecraftNest: () => boolean
  reset: () => void
}

export const useExtendedServerStore = create<ExtendedServerState>()(
  devtools(
    (set, get) => ({
      // Initial state
      extendedServer: null,
      loading: false,
      error: null,

      // Actions
      fetchExtendedServer: async (serverInternalId: number | string) => {
        set({ loading: true, error: null })

        try {
          const userStore = useUserStore.getState()
          const token = userStore.data?.token

          if (!token) {
            console.log(
              '[DEBUG] No token available, skipping extended server fetch'
            )
            set({ loading: false, error: 'No authentication token available' })
            return
          }

          console.log(
            '[DEBUG] Fetching extended server info for ID:',
            serverInternalId
          )
          const serverData = await getServer(token, Number(serverInternalId))

          const extendedServerInfo: ExtendedServerInfo = {
            id: serverData.attributes.id,
            nestId: serverData.attributes.nest,
            eggId: serverData.attributes.egg,
            externalId: serverData.attributes.external_id,
            suspended: serverData.attributes.suspended,
          }

          console.log(
            '[DEBUG] Extended server info received:',
            extendedServerInfo
          )
          set({
            extendedServer: extendedServerInfo,
            loading: false,
            error: null,
          })
        } catch (error: any) {
          console.error('[DEBUG] Error fetching extended server:', error)
          set({
            loading: false,
            error:
              error?.message || 'Failed to fetch extended server information',
          })
        }
      },

      setExtendedServer: (server: ExtendedServerInfo) => {
        set({ extendedServer: server })
      },

      isMinecraftNest: () => {
        const extendedServer = get().extendedServer
        return extendedServer?.nestId === autoSubdomainConfig.minecraftNestId
      },

      reset: () => {
        set({
          extendedServer: null,
          loading: false,
          error: null,
        })
      },
    }),
    { name: 'extended-server-store' }
  )
)
