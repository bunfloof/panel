import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import getAutoSubdomain from '@/api/v1/subdomains/getAutoSubdomain'
import { useUserStore } from './userStore'
import { useExtendedServerStore } from './extendedServerStore'
import { autoSubdomainConfig } from '@/config/autoSubdomain'

interface Allocation {
  id: number
  ip: string
  ip_alias: string | null
  port: number
  notes: string | null
  is_default: boolean
}

interface SubdomainObject {
  id: number
  server_uuid: string
  selectedname: string
  selectedzone: string
  selectedrecordtype: string
  selectedproxystatus: string
  selectedttl: string
  selectedip: string
  selectedcontent: string
  selectedport: number
  created_at: string
  updated_at: string
}

interface SubdomainState {
  // State
  subdomain: string | null
  loading: boolean
  error: string | null

  // Actions
  fetchSubdomain: (serverUuid: string, retryCount?: number) => Promise<void>
  updateSubdomainIfPrimary: (
    subdomain: {
      ip: string
      port: number
      domain: string
      recordType: string
    },
    allocations: Allocation[]
  ) => void
  removeSubdomainIfPrimary: (
    deletedSubdomain: { ip: string; port: number },
    allocations: Allocation[],
    allSubdomains: SubdomainObject[]
  ) => void
  setSubdomain: (subdomain: string | null) => void
  reset: () => void
}

export const useSubdomainStore = create<SubdomainState>()(
  devtools(
    (set, get) => ({
      // Initial state
      subdomain: null,
      loading: false,
      error: null,

      // Actions
      fetchSubdomain: async (serverUuid: string, retryCount = 0) => {
        set({ loading: true, error: null })

        try {
          const userStore = useUserStore.getState()
          const token = userStore.data?.token

          if (!token) {
            console.log('[DEBUG] No token available, skipping subdomain fetch')
            set({ loading: false, error: 'No authentication token available' })
            return
          }

          // Check if extended server data is available
          const extendedServerStore = useExtendedServerStore.getState()
          const extendedServer = extendedServerStore.extendedServer

          if (!extendedServer) {
            // Retry up to 3 times with increasing delays
            if (retryCount < 3) {
              console.log(
                `[DEBUG] Extended server data not available yet, retrying in ${
                  (retryCount + 1) * 500
                }ms (attempt ${retryCount + 1}/3)`
              )
              setTimeout(() => {
                get().fetchSubdomain(serverUuid, retryCount + 1)
              }, (retryCount + 1) * 500)
              return
            } else {
              console.log(
                '[DEBUG] Extended server data not available after retries, skipping subdomain fetch'
              )
              set({
                loading: false,
                error: 'Extended server data not available after retries',
              })
              return
            }
          }

          // Check if this server is a Minecraft nest
          console.log(
            '[DEBUG] Checking if server is Minecraft nest for UUID:',
            serverUuid
          )

          if (extendedServer.nestId !== autoSubdomainConfig.minecraftNestId) {
            console.log(
              '[DEBUG] Server is not a Minecraft nest (nest ID:',
              extendedServer.nestId,
              ', expected:',
              autoSubdomainConfig.minecraftNestId,
              '), skipping auto subdomain fetch'
            )
            set({ loading: false, error: null, subdomain: null })
            return
          }

          console.log(
            '[DEBUG] Server is Minecraft nest, proceeding with subdomain fetch'
          )
          console.log('[DEBUG] Fetching subdomain for UUID:', serverUuid)
          const subdomainData = await getAutoSubdomain(token, serverUuid)
          console.log('[DEBUG] Subdomain data received:', subdomainData)

          if (subdomainData.success && subdomainData.subdomain) {
            set({
              subdomain: subdomainData.subdomain,
              loading: false,
              error: null,
            })
            console.log('[DEBUG] Subdomain set:', subdomainData.subdomain)
          } else {
            set({ loading: false, error: null })
          }
        } catch (subdomainError: any) {
          console.error('[DEBUG] Error fetching subdomain:', subdomainError)
          set({
            loading: false,
            error: subdomainError?.message || 'Failed to fetch subdomain',
          })
        }
      },

      updateSubdomainIfPrimary: (
        subdomain: {
          ip: string
          port: number
          domain: string
          recordType: string
        },
        allocations: Allocation[]
      ) => {
        // Only handle A and SRV records
        if (subdomain.recordType !== 'A' && subdomain.recordType !== 'SRV')
          return

        if (!allocations) return

        // Find the default allocation
        const defaultAllocation = allocations.find(
          (allocation) => allocation.is_default
        )
        if (!defaultAllocation) return

        // Check if this subdomain matches the default allocation
        const isMatchingPrimaryAllocation =
          defaultAllocation.ip === subdomain.ip &&
          defaultAllocation.port === subdomain.port

        if (isMatchingPrimaryAllocation) {
          console.log('[DEBUG] Updating primary subdomain:', subdomain.domain)
          set({ subdomain: subdomain.domain })
        }
      },

      removeSubdomainIfPrimary: (
        deletedSubdomain: { ip: string; port: number },
        allocations: Allocation[],
        allSubdomains: SubdomainObject[]
      ) => {
        if (!allocations) return

        // Find the default allocation
        const defaultAllocation = allocations.find(
          (allocation) => allocation.is_default
        )
        if (!defaultAllocation) return

        // Check if the deleted subdomain was for the default allocation
        const wasMatchingPrimaryAllocation =
          defaultAllocation.ip === deletedSubdomain.ip &&
          defaultAllocation.port === deletedSubdomain.port

        if (wasMatchingPrimaryAllocation) {
          console.log(
            '[DEBUG] Deleted subdomain was for primary allocation, looking for replacement...'
          )

          // Look for other subdomains that point to the same primary allocation
          const remainingPrimarySubdomains = allSubdomains.filter(
            (subdomain) =>
              subdomain.selectedip === defaultAllocation.ip &&
              subdomain.selectedport === defaultAllocation.port &&
              (subdomain.selectedrecordtype === 'A' ||
                subdomain.selectedrecordtype === 'SRV')
          )

          if (remainingPrimarySubdomains.length > 0) {
            // Pick the first remaining subdomain for the primary allocation
            const replacementSubdomain = remainingPrimarySubdomains[0]
            const newDomain = `${replacementSubdomain.selectedname}.${replacementSubdomain.selectedzone}`
            console.log(
              '[DEBUG] Found replacement primary subdomain:',
              newDomain
            )
            set({ subdomain: newDomain })
          } else {
            console.log(
              '[DEBUG] No remaining subdomains for primary allocation, clearing store'
            )
            set({ subdomain: null })
          }
        }
      },

      setSubdomain: (subdomain: string | null) => {
        set({ subdomain })
      },

      reset: () => {
        set({
          subdomain: null,
          loading: false,
          error: null,
        })
      },
    }),
    { name: 'subdomain-store' }
  )
)
