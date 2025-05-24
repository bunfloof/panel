'use client'
import {
  ReactNode,
  useEffect,
  useState,
  useCallback,
  useRef,
  Suspense,
} from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { useUserStore } from '@/stores/userStore'
import MainNavigation from '@/app/components/MainNavigation'
import MainSubNavigation from '@/app/components/MainSubNavigation'

interface AuthGuardProps {
  children: ReactNode
}

type AuthState = 'loading' | 'authenticated' | 'unauthenticated' | 'redirecting'

function AuthGuardContent({ children }: AuthGuardProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { data: user, fetchUserData } = useUserStore()
  const [authState, setAuthState] = useState<AuthState>('loading')
  const isCheckingRef = useRef(false)

  const isAuthPath = pathname?.startsWith('/auth/')

  const checkAuthentication = useCallback(async () => {
    // Prevent multiple simultaneous checks
    if (isCheckingRef.current) return

    isCheckingRef.current = true
    setAuthState('loading')

    try {
      let currentUser = user

      // If no user in store, try to fetch user data
      if (!currentUser) {
        currentUser = await fetchUserData()
      }

      // Now check if user is authenticated and on auth page
      if (isAuthPath && currentUser) {
        const fromParam = searchParams.get('from')
        const redirectTo = fromParam || '/'
        await router.push(redirectTo)
        return
      }

      // If on auth path but not authenticated, allow access
      if (isAuthPath) {
        setAuthState('authenticated') // Auth pages are always accessible
        return
      }

      // For protected routes, check if user is authenticated
      if (currentUser) {
        setAuthState('authenticated')
      } else {
        setAuthState('redirecting')
        const redirectUrl = `/auth/login${
          pathname ? `?from=${encodeURIComponent(pathname)}` : ''
        }`
        await router.push(redirectUrl)
      }
    } catch (error) {
      console.error('Authentication check failed:', error)

      // If on auth page and error occurs, still allow access
      if (isAuthPath) {
        setAuthState('authenticated')
        return
      }

      // For protected routes, redirect to login on error
      setAuthState('redirecting')
      const redirectUrl = `/auth/login${
        pathname ? `?from=${encodeURIComponent(pathname)}` : ''
      }`
      await router.push(redirectUrl)
    } finally {
      isCheckingRef.current = false
    }
  }, [user, fetchUserData, router, pathname, isAuthPath, searchParams])

  useEffect(() => {
    checkAuthentication()
  }, [checkAuthentication])

  // Reset auth state when pathname changes to non-auth routes
  useEffect(() => {
    if (!isAuthPath && authState === 'authenticated' && !user) {
      setAuthState('loading')
    }
  }, [pathname, isAuthPath, authState, user])

  // Redirecting state
  if (authState === 'redirecting') {
    return null
  }

  // Auth pages render without navigation
  if (isAuthPath) {
    return <main>{children}</main>
  }

  // Protected routes require authentication
  if (authState !== 'authenticated' || !user) {
    return null
  }

  return (
    <>
      <MainNavigation />
      <MainSubNavigation>
        <main>{children}</main>
      </MainSubNavigation>
    </>
  )
}

function AuthGuardFallback() {
  return null // or a loading spinner if desired
}

export function AuthGuard({ children }: AuthGuardProps) {
  return (
    <Suspense fallback={<AuthGuardFallback />}>
      <AuthGuardContent>{children}</AuthGuardContent>
    </Suspense>
  )
}
