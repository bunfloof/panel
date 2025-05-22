'use client'

import { ReactNode, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useUserStore } from '@/stores/userStore'
import MainNavigation from '@/app/components/MainNavigation'
import MainSubNavigation from '@/app/components/MainSubNavigation'

interface AuthGuardProps {
  children: ReactNode
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { data: user, fetchUserData } = useUserStore()
  const isAuthPath = pathname?.startsWith('/auth/')

  useEffect(() => {
    const checkAuth = async () => {
      // Don't redirect on auth pages
      if (isAuthPath) {
        return
      }

      try {
        // First check if already authenticated via the store
        if (user) {
          return
        }

        // Attempt to fetch user data
        const userData = await fetchUserData()

        // If we couldn't get user data, redirect to login
        if (!userData) {
          router.push(
            `/auth/login${
              pathname ? `?from=${encodeURIComponent(pathname)}` : ''
            }`
          )
        }
      } catch (error) {
        // If there's an error, redirect to login
        router.push(
          `/auth/login${
            pathname ? `?from=${encodeURIComponent(pathname)}` : ''
          }`
        )
      }
    }

    checkAuth()
  }, [user, router, pathname, fetchUserData, isAuthPath])

  // If on auth path, just render children without navigation
  if (isAuthPath) {
    return <main>{children}</main>
  }

  // Otherwise render with navigation
  return (
    <>
      <MainNavigation />
      <MainSubNavigation>
        <main>{children}</main>
      </MainSubNavigation>
    </>
  )
}
