'use client'

import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PlusIcon } from 'lucide-react'

export function AddSubuserButton() {
  const params = useParams()
  const router = useRouter()
  const serverId = params?.id as string

  return (
    <Button
      onClick={() => router.push(`/server/${serverId}/users/new`)}
      className="w-full sm:w-auto"
    >
      <PlusIcon className="h-4 w-4 mr-2" />
      Add User
    </Button>
  )
}
