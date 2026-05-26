import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import {
  BeroDownloadRegion,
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
 *
 * IMPORTANT: This is a one-shot snapshot - it does NOT subscribe React to
 * store changes. Use `useEffectiveBeroRegion()` from a React component if you
 * need the URL to update reactively (e.g. an `<a href>` rendered at render
 * time).
 */
export const getEffectiveBeroRegion = (): BeroDownloadRegion => {
  const id = useBeroRegionStore.getState().getEffectiveRegionId()
  return getBeroRegionById(id)
}

/**
 * React hook variant of `getEffectiveBeroRegion`. Subscribes the calling
 * component to changes in the manual/auto region so anything rendered from it
 * (like a download `href`) re-renders when the region switches.
 */
export const useEffectiveBeroRegion = (): BeroDownloadRegion => {
  const manualRegionId = useBeroRegionStore((s) => s.manualRegionId)
  const autoRegionId = useBeroRegionStore((s) => s.autoRegionId)
  return getBeroRegionById(manualRegionId ?? autoRegionId)
}
