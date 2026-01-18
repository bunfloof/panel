'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'

// This is just a wrapper that redirects to the edit page with the appropriate "new file" flag
export default function NewFilePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { server } = useServerStore()
  const serverId = server?.uuid as string

  useEffect(() => {
    // Get the directory from the URL params (passed from the file manager)
    const directory = searchParams?.get('dir') || '/'
    
    // Redirect to the edit page with new=true flag and preserve the directory
    router.replace(`/server/${serverId}/files/edit?new=true&dir=${encodeURIComponent(directory)}`)
  }, [serverId, router, searchParams])

  return null
}
