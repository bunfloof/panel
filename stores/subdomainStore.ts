import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import getAutoSubdomain from '@/api/v1/subdomains/getAutoSubdomain'
import { useUserStore } from './userStore'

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
  fetchSubdomain: (serverUuid: string) => Promise<void>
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
      fetchSubdomain: async (serverUuid: string) => {
        set({ loading: true, error: null })

        try {
          const userStore = useUserStore.getState()
          const token = userStore.data?.token

          if (token) {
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
          } else {
            console.log('[DEBUG] No token available, skipping subdomain fetch')
            set({ loading: false, error: 'No authentication token available' })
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
