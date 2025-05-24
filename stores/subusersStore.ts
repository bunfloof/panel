import { create } from 'zustand'
import { Subuser } from '@/api/server/users/getServerSubusers'

interface SubusersStore {
  // State
  subusers: Subuser[]

  // Actions
  setSubusers: (subusers: Subuser[]) => void
  appendSubuser: (subuser: Subuser) => void
  updateSubuser: (subuser: Subuser) => void
  removeSubuser: (uuid: string) => void
}

export const useSubusersStore = create<SubusersStore>((set) => ({
  // Initial state
  subusers: [],

  // Actions
  setSubusers: (subusers) => set({ subusers }),

  appendSubuser: (subuser) =>
    set((state) => {
      // Check if the subuser already exists
      const exists = state.subusers.some((s) => s.uuid === subuser.uuid)

      if (exists) {
        // Update the existing subuser
        return {
          subusers: state.subusers.map((s) =>
            s.uuid === subuser.uuid ? subuser : s
          ),
        }
      } else {
        // Add the new subuser
        return {
          subusers: [...state.subusers, subuser],
        }
      }
    }),

  updateSubuser: (subuser) =>
    set((state) => ({
      subusers: state.subusers.map((s) =>
        s.uuid === subuser.uuid ? subuser : s
      ),
    })),

  removeSubuser: (uuid) =>
    set((state) => ({
      subusers: state.subusers.filter((s) => s.uuid !== uuid),
    })),
}))
