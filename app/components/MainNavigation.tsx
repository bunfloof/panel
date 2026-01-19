'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useTheme } from 'next-themes'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { LogOut, Cog, User as UserIcon, Loader2 } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getGravatarUrl } from '@/lib/gravatar'

export default function MainNavigation() {
  const pathname = usePathname()
  const router = useRouter()
  const { theme } = useTheme()
  const { server } = useServerStore()
  const {
    data: user,
    isAdmin,
    fetchUserData,
    logout: userLogout,
    loading: userLoading,
  } = useUserStore()
  const [title, setTitle] = useState('Pterodactyl')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  // Track first load to avoid flash of incorrect UI
  const [isFirstLoad, setIsFirstLoad] = useState(true)

  // Fetch user data on component mount
  useEffect(() => {
    const loadUser = async () => {
      await fetchUserData()
      // Mark first load as complete after authentication check
      setIsFirstLoad(false)
    }

    if (!user) {
      loadUser()
    } else {
      setIsFirstLoad(false)
    }
  }, [user, fetchUserData])

  // Check if we're on a server page by analyzing the pathname
  useEffect(() => {
    if (pathname && pathname.startsWith('/server/')) {
      // We're on a server page, use server name if available
      if (server && server.name) {
        setTitle(server.name)
      } else {
        // We're on a server page but server data isn't loaded yet or there's no name
        // Extract the server ID from the URL as a fallback
        const serverIdMatch = pathname.match(/\/server\/([^/]+)/)
        if (serverIdMatch && serverIdMatch[1]) {
          setTitle(`Server ${serverIdMatch[1]}`)
        } else {
          setTitle('Pterodactyl')
        }
      }
    } else {
      // We're not on a server page, use default title
      setTitle('Pterodactyl')
    }
  }, [pathname, server])

  // Handle logout
  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await userLogout()
      router.push('/oauth2-shibboleth/v1/profile')
      router.refresh()
    } catch (error) {
      toast.error('Failed to log out' + error)
      setIsLoggingOut(false)
    }
  }

  // Don't render user-specific UI elements during first load to avoid flashing
  const isLoading = isFirstLoad || userLoading

  return (
    <nav className="bg-background p-4 border-b border-border max-h-[3.5rem]">
      <div className="mx-auto flex justify-between items-center">
        <Link href="/" className="flex items-center">
          {theme === 'springracks' && title === 'Pterodactyl' ? (
            <Image
              src="/app/images/springrackslogo1.png"
              alt="Springracks"
              width={140}
              height={32}
              className="h-8 w-auto"
              priority
            />
          ) : (
            <span className="text-xl font-bold">{title}</span>
          )}
        </Link>

        {/* Navigation menu */}
        <div className="flex items-center space-x-4">
          {!isLoading && user && (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-8 w-8 p-0 rounded-full"
                    aria-label="User menu"
                  >
                    <Avatar className="h-8 w-8 -mt-2">
                      <AvatarImage
                        src={getGravatarUrl(user.email, 64)}
                        alt={user.username}
                      />
                      <AvatarFallback className="bg-card text-primary">
                        {user.username.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <div className="flex items-center justify-start p-2">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium">{user.username}</p>
                      <p className="text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push('/account')}>
                    <UserIcon className="mr-2 h-4 w-4" />
                    <span>Account</span>
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem
                      onClick={() => window.open('/admin', '_blank')}
                    >
                      <Cog className="mr-2 h-4 w-4" />
                      <span>Admin</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={isLoggingOut}
                    onClick={handleLogout}
                    className="text-red-500 focus:text-red-500"
                  >
                    {isLoggingOut ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <LogOut className="mr-2 h-4 w-4" />
                    )}
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}

          {!isLoading &&
            !user &&
            !pathname?.startsWith('/oauth2-shibboleth/v1/profile') && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push('/oauth2-shibboleth/v1/profile')}
              >
                Log in
              </Button>
            )}

          {isLoading && (
            <div className="h-8 w-8 flex items-center justify-center">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
