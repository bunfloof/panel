import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface SidebarState {
  // State
  isOpen: boolean
  isClient: boolean

  // Actions
  toggle: () => void
  open: () => void
  close: () => void
  setIsClient: (isClient: boolean) => void
}

export const useSidebarStore = create<SidebarState>()(
  devtools(
    (set, get) => ({
      // Initial state
      isOpen: false,
      isClient: false,

      // Actions
      toggle: () => {
        const newState = !get().isOpen
        set({ isOpen: newState })

        // Save to localStorage on desktop
        if (
          get().isClient &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 768
        ) {
          localStorage.setItem('sidebarOpen', JSON.stringify(newState))
        }
      },

      open: () => {
        set({ isOpen: true })

        // Save to localStorage on desktop
        if (
          get().isClient &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 768
        ) {
          localStorage.setItem('sidebarOpen', JSON.stringify(true))
        }
      },

      close: () => {
        set({ isOpen: false })

        // Save to localStorage on desktop
        if (
          get().isClient &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 768
        ) {
          localStorage.setItem('sidebarOpen', JSON.stringify(false))
        }
      },

      setIsClient: (isClient: boolean) => {
        set({ isClient })

        // Load from localStorage when client-side hydration completes
        if (
          isClient &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 768
        ) {
          const saved = localStorage.getItem('sidebarOpen')
          const shouldBeOpen = saved !== null ? JSON.parse(saved) : true
          set({ isOpen: shouldBeOpen })
        }
      },
    }),
    { name: 'sidebar-store' }
  )
)
