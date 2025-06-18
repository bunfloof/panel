import { create } from 'zustand'

interface BackupSelectionState {
  selectedItems: string[]
  appendSelectedItem: (path: string) => void
  removeSelectedItem: (path: string) => void
  setSelectedItems: (paths: string[]) => void
  clearSelection: () => void
  isItemSelected: (path: string) => boolean
}

export const useBackupSelectionStore = create<BackupSelectionState>(
  (set, get) => ({
    selectedItems: [],

    appendSelectedItem: (path: string) =>
      set((state) => ({
        selectedItems: [...state.selectedItems, path],
      })),

    removeSelectedItem: (path: string) =>
      set((state) => ({
        selectedItems: state.selectedItems.filter((item) => item !== path),
      })),

    setSelectedItems: (paths: string[]) =>
      set({
        selectedItems: paths,
      }),

    clearSelection: () =>
      set({
        selectedItems: [],
      }),

    isItemSelected: (path: string) => {
      const state = get()
      return state.selectedItems.includes(path)
    },
  })
)
