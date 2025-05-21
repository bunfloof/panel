'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useServerStore } from '@/stores/serverStore'

// This is just a wrapper that redirects to the edit page with the appropriate "new file" flag
export default function NewFilePage() {
  const router = useRouter()
  const { server } = useServerStore()
  const serverId = server?.uuid as string

  useEffect(() => {
    // Just redirect to the edit page
    router.replace(`/server/${serverId}/files/edit`)
  }, [serverId, router])

  return null
}
