import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { logout as authLogout } from '@/api/auth'

export interface UserData {
  id: number
  uuid?: string
  username: string
  email: string
  firstName: string
  lastName: string
  language: string
  admin: boolean
  rootAdmin: boolean
  useTotp?: boolean
  token?: string // Added token field
}

interface UserState {
  // State
  data: UserData | null
  loading: boolean
  error: string | null
  isAdmin: boolean
  isLoggedIn: boolean // New property to track login status

  // Actions
  fetchUserData: () => Promise<UserData | null>
  setUserData: (data: UserData) => void
  updateUserData: (data: Partial<UserData>) => void
  updateUserEmail: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  reset: () => void
}

export const useUserStore = create<UserState>()(
  devtools(
    (set, get) => ({
      // Initial state
      data: null,
      loading: false,
      error: null,
      isAdmin: false,
      isLoggedIn: false,

      // Actions
      fetchUserData: async () => {
        set({ loading: true, error: null })

        try {
          // Fetch both user account data and token in parallel
          const [accountRes, tokenRes] = await Promise.all([
            fetch('/api/client/account', {
              credentials: 'include',
              cache: 'no-store',
            }),
            fetch('/api/client/draegon', {
              credentials: 'include',
              cache: 'no-store',
            }),
          ])

          // Check account response
          if (!accountRes.ok) {
            const errorData = await accountRes.json().catch(() => ({}))
            const errorMessage =
              errorData.error ||
              `Failed to fetch user details: ${accountRes.status}`
            throw new Error(errorMessage)
          }

          const data = await accountRes.json()

          // Handle token response (make it optional in case it fails)
          let token: string | undefined
          try {
            if (tokenRes.ok) {
              const tokenData = await tokenRes.json()
              token = tokenData.token
            } else {
              console.warn('[WARNING] Failed to fetch token:', tokenRes.status)
            }
          } catch (tokenErr) {
            console.warn('[WARNING] Error parsing token response:', tokenErr)
          }

          // Transform the API response to match our UserData interface
          const userData: UserData = {
            id: data.attributes.id,
            username: data.attributes.username,
            email: data.attributes.email,
            firstName: data.attributes.first_name,
            lastName: data.attributes.last_name,
            language: data.attributes.language,
            admin: data.attributes.admin,
            rootAdmin: data.attributes.admin, // For now, we'll consider admin as root admin
            token: token,
          }

          set({
            data: userData,
            isAdmin: userData.admin,
            isLoggedIn: true,
            error: null,
            loading: false,
          })

          return userData
        } catch (err: any) {
          console.error('[ERROR] Failed to fetch user:', err)
          set({
            error: err?.message || 'Failed to load user information',
            loading: false,
            isLoggedIn: false,
          })
          return null
        }
      },

      setUserData: (data: UserData) => {
        set({
          data,
          isAdmin: data.admin || data.rootAdmin,
          isLoggedIn: true,
        })
      },

      updateUserData: (data: Partial<UserData>) => {
        const currentData = get().data
        if (!currentData) return

        const updatedData = {
          ...currentData,
          ...data,
        }

        set({
          data: updatedData,
          isAdmin: updatedData.admin || updatedData.rootAdmin,
        })
      },

      updateUserEmail: async (email: string, password: string) => {
        try {
          const res = await fetch('/api/client/account/email', {
            method: 'PUT',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email,
              password,
            }),
          })

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({}))
            throw new Error(errorData.error || 'Failed to update email')
          }

          // Update the user data with the new email
          get().updateUserData({ email })
        } catch (err: any) {
          throw err
        }
      },

      logout: async () => {
        try {
          await authLogout()
          get().reset()
        } catch (err) {
          console.error('[ERROR] Failed to logout:', err)
          throw err
        }
      },

      reset: () => {
        set({
          data: null,
          loading: false,
          error: null,
          isAdmin: false,
          isLoggedIn: false,
        })
      },
    }),
    { name: 'user-store' }
  )
)
