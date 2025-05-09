'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'

export default function MainNavigation() {
  const pathname = usePathname()
  const { server } = useServerStore()
  const [title, setTitle] = useState('Furweb')

  // Check if we're on a server page by analyzing the pathname
  useEffect(() => {
    console.log(pathname)
    if (pathname && pathname.startsWith('/server/')) {
      // We're on a server page, use server name if available
      if (server && server.name) {
        setTitle(server.name)
      } else {
        // We're on a server page but server data isn't loaded yet or there's no name
        // Extract the server ID from the URL as a fallback
        const serverIdMatch = pathname.match(/\/app\/server\/([^/]+)/)
        if (serverIdMatch && serverIdMatch[1]) {
          setTitle(`Server ${serverIdMatch[1]}`)
        } else {
          setTitle('Furweb')
        }
      }
    } else {
      // We're not on a server page, use default title
      setTitle('Furweb')
    }
  }, [pathname, server])

  return (
    <nav className="bg-black text-white p-4 h-[3.5rem]">
      <div className="mx-auto flex justify-between items-center">
        <Link href="/" className="text-xl font-bold">
          {title}
        </Link>

        {/* You could add additional navigation items here */}
        <div className="flex items-center space-x-4">
          {server && (
            <Link href="/app" className="hover:text-gray-300">
              Dashboard
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}
