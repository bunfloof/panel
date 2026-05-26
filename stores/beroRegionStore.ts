import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import {
  BeroDownloadRegionId,
  DEFAULT_BERO_REGION_ID,
  getBeroRegionById,
} from '@/config/kopia'

interface BeroRegionState {
  // The region the user explicitly chose. `null` means no manual preference and
  // we should auto-pick the fastest region (falling back to the default).
  manualRegionId: BeroDownloadRegionId | null

  // The auto-picked region (lowest ping). Not persisted - recalculated every
  // session based on live pings.
  autoRegionId: BeroDownloadRegionId

  // Actions
  setManualRegion: (id: BeroDownloadRegionId | null) => void
  setAutoRegion: (id: BeroDownloadRegionId) => void

  // Getters
  getEffectiveRegionId: () => BeroDownloadRegionId
}

export const useBeroRegionStore = create<BeroRegionState>()(
  devtools(
    persist(
      (set, get) => ({
        manualRegionId: null,
        autoRegionId: DEFAULT_BERO_REGION_ID,

        setManualRegion: (id) => set({ manualRegionId: id }),
        setAutoRegion: (id) => set({ autoRegionId: id }),

        getEffectiveRegionId: () => {
          const { manualRegionId, autoRegionId } = get()
          return manualRegionId ?? autoRegionId
        },
      }),
      {
        name: 'bero-download-region',
        // Only the manual preference is persisted - the auto region is
        // recomputed each session from live ping measurements.
        partialize: (state) => ({ manualRegionId: state.manualRegionId }),
      }
    ),
    { name: 'bero-region-store' }
  )
)

/**
 * Get the currently effective download region (manual preference or auto).
 * Safe to call from non-React code (e.g. download.ts).
 */
export const getEffectiveBeroRegion = () => {
  const id = useBeroRegionStore.getState().getEffectiveRegionId()
  return getBeroRegionById(id)
}
