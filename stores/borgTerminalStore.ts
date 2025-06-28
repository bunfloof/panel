import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Connection state enum
export type ConnectionState = 'connecting' | 'connected' | 'disconnected'

interface BorgTerminalState {
  // Console UI state
  consoleHeight: number
  isConsoleVisible: boolean
  consoleOutput: string[]
  isConnected: boolean
  connectionState: ConnectionState
  isAtBottom: boolean
  shouldAutoScroll: boolean

  // Actions
  setConsoleHeight: (height: number) => void
  setIsConsoleVisible: (visible: boolean) => void
  addConsoleOutput: (message: string) => void
  setConsoleOutput: (output: string[]) => void
  setIsConnected: (connected: boolean) => void
  setConnectionState: (state: ConnectionState) => void
  setIsAtBottom: (atBottom: boolean) => void
  setShouldAutoScroll: (autoScroll: boolean) => void
  clearConsoleOutput: () => void
}

export const useBorgTerminalStore = create<BorgTerminalState>()(
  persist(
    (set, get) => ({
      // Initial state
      consoleHeight: 300,
      isConsoleVisible: true,
      consoleOutput: [],
      isConnected: false,
      connectionState: 'disconnected',
      isAtBottom: true,
      shouldAutoScroll: true,

      // Actions - these are stable and won't change reference
      setConsoleHeight: (height) => set({ consoleHeight: height }),
      setIsConsoleVisible: (visible) => set({ isConsoleVisible: visible }),

      addConsoleOutput: (message) => {
        const state = get()
        const updated = [...state.consoleOutput, message]
        set({
          consoleOutput: updated.length > 1000 ? updated.slice(-1000) : updated,
        })
      },

      setConsoleOutput: (output) => set({ consoleOutput: output }),
      setIsConnected: (connected) => set({ isConnected: connected }),
      setConnectionState: (state) => {
        set({
          connectionState: state,
          isConnected: state === 'connected',
        })
      },
      setIsAtBottom: (atBottom) => set({ isAtBottom: atBottom }),
      setShouldAutoScroll: (autoScroll) =>
        set({ shouldAutoScroll: autoScroll }),
      clearConsoleOutput: () => set({ consoleOutput: [] }),
    }),
    {
      name: 'borg-terminal-storage',
      // Only persist UI state, not connection state or console output
      partialize: (state) => ({
        consoleHeight: state.consoleHeight,
        isConsoleVisible: state.isConsoleVisible,
        // Don't persist consoleOutput - should start fresh on page reload
        isAtBottom: state.isAtBottom,
        shouldAutoScroll: state.shouldAutoScroll,
        // Don't persist connection state as it should reset on page reload
      }),
    }
  )
)
