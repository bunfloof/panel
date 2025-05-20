'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ServerDatabase } from '@/api/server/databases/types'
import { rotateDatabasePassword } from '@/api/server/databases'
import { useServerStore } from '@/stores/serverStore'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'

interface RotatePasswordButtonProps {
  databaseId: string
  onUpdate: (database: ServerDatabase) => void
}

export function RotatePasswordButton({ databaseId, onUpdate }: RotatePasswordButtonProps) {
  const [loading, setLoading] = useState(false)
  const { server } = useServerStore()

  const handleRotatePassword = async () => {
    if (!server) return
    
    if (!confirm('Are you sure you want to rotate this database password? This will invalidate any existing connections using the current password.')) {
      return
    }

    setLoading(true)
    try {
      const updatedDatabase = await rotateDatabasePassword(server.uuid, databaseId)
      onUpdate(updatedDatabase)
      toast.success('Database password rotated successfully')
    } catch (error) {
      console.error(error)
      toast.error('Failed to rotate database password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant="outline"
      onClick={handleRotatePassword}
      disabled={loading || !server}
    >
      {loading ? (
        <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
      ) : (
        <RefreshCw className="h-4 w-4 mr-1" />
      )}
      Rotate Password
    </Button>
  )
} 