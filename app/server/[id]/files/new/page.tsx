'use client'

import { useEffect } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { useFilesStore } from '@/stores/filesStore'

// This is just a wrapper that redirects to the edit page with the appropriate "new file" flag
export default function NewFilePage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()

  const serverId = params.id

  // Get directory from query params if available
  const directory = searchParams.get('dir') || '/'

  useEffect(() => {
    // Just redirect to the edit page
    router.replace(`/server/${serverId}/files/edit`)
  }, [serverId, router])

  return null
}
