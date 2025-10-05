'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import {
  Drawer,
  DrawerContent,
  DrawerTrigger,
  DrawerClose,
  DrawerTitle,
  DrawerHeader,
} from '@/components/ui/drawer'

const menuItems = [
  { name: 'Account', path: '/account', badge: null },
  { name: 'Preferences', path: '/account/preferences', badge: 'New themes' },
  { name: 'API Credentials', path: '/account/api', badge: null },
  { name: 'Activity', path: '/account/activity', badge: null },
]

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  return (
    <div>
      {/* First container section with Account header */}
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-10">
          <div>
            <h1 className="text-3xl font-medium">Account Settings</h1>
          </div>

          <div className="md:hidden">
            <Drawer>
              <DrawerTrigger asChild>
                <Button variant="outline" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader className="sr-only">
                  <DrawerTitle>Account Menu</DrawerTitle>
                </DrawerHeader>
                <div className="pr-2 pl-2 pb-6 pt-2">
                  <nav className="grid">
                    {menuItems.map((item) => (
                      <DrawerClose asChild key={item.path}>
                        <Link
                          href={item.path}
                          className={`px-4 py-2.5 rounded-md text-sm flex items-center justify-between ${
                            pathname === item.path
                              ? 'font-semibold'
                              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                          }`}
                        >
                          <span>{item.name}</span>
                          {item.badge && (
                            <Badge
                              variant="secondary"
                              className="ml-2 !bg-green-500 !text-white !border-transparent"
                            >
                              {item.badge}
                            </Badge>
                          )}
                        </Link>
                      </DrawerClose>
                    ))}
                  </nav>
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </div>
      </div>

      {/* Full width border outside of container */}
      <Separator className="w-full" />

      {/* Second container section with main content */}
      <div className="container mx-auto px-4">
        <div className="gap-6 py-6 md:flex">
          {/* Side Menu - Hidden on mobile */}
          <nav className="hidden md:block md:w-64 text-sm">
            <div className="grid gap-0.5">
              {menuItems.map((item) => (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`px-4 py-2 rounded-md flex items-center justify-between ${
                    pathname === item.path
                      ? 'bg-secondary font-semibold'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  <span>{item.name}</span>
                  {item.badge && (
                    <Badge
                      variant="secondary"
                      className="ml-2 !bg-green-500 !text-white !border-transparent"
                    >
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          </nav>

          {/* Main Content */}
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </div>
  )
}
