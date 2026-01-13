'use client'

import { useState, useEffect, useCallback } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Calendar, Settings, Loader2 } from 'lucide-react'
import { getPolicy, KopiaPolicy } from '@/api/kopia'
import { KopiaBackupPolicyModal } from './KopiaBackupPolicyModal'

// Format interval seconds to human readable
function formatIntervalSeconds(seconds: number): string {
  if (seconds < 3600) {
    return `every ${Math.floor(seconds / 60)} minutes`
  } else if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600)
    return `every ${hours} hour${hours !== 1 ? 's' : ''}`
  } else {
    const days = Math.floor(seconds / 86400)
    return `every ${days} day${days !== 1 ? 's' : ''}`
  }
}

export default function KopiaBackupScheduleRow() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [policy, setPolicy] = useState<KopiaPolicy | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showPolicyModal, setShowPolicyModal] = useState(false)

  const loadPolicy = useCallback(async () => {
    if (!server?.uuid || !user?.token) return

    setIsLoading(true)
    try {
      const data = await getPolicy(server.uuid, user.token)
      setPolicy(data)
    } catch {
      setPolicy(null)
    } finally {
      setIsLoading(false)
    }
  }, [server?.uuid, user?.token])

  useEffect(() => {
    loadPolicy()
  }, [loadPolicy])

  const handlePolicyUpdated = () => {
    loadPolicy()
  }

  const getStatusText = () => {
    if (!policy) {
      return 'Please setup an backup schedule now. You have a total of 30 backup slots.'
    }

    if (policy.snapshot_interval_seconds === 0) {
      return 'Please setup an backup schedule now. You have a total of 30 backup slots.'
    }

    return formatIntervalSeconds(policy.snapshot_interval_seconds)
  }

  const getStatusColor = () => {
    if (!policy) return 'text-red-500'
    if (policy.snapshot_interval_seconds === 0) return 'text-red-600'
    return 'text-green-600'
  }

  const hasSchedule = policy && policy.snapshot_interval_seconds > 0

  return (
    <>
      <tr className="border-b odd:bg-muted/20">
        <th className="p-4 text-left font-medium text-muted-foreground">
          <div className="flex items-center gap-2">Automatic Backups</div>
        </th>
        <td className="px-4" colSpan={2}>
          <div className="flex items-center gap-2">
            {isLoading ? (
              <span className="text-sm text-muted-foreground flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading...
              </span>
            ) : (
              <span className={`text-sm ${getStatusColor()}`}>
                {getStatusText()}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPolicyModal(true)}
            >
              {hasSchedule ? (
                <>
                  <Settings className="w-4 h-4 mr-1" />
                  Manage
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4 mr-1" />
                  Setup
                </>
              )}
            </Button>
          </div>
        </td>
      </tr>

      <KopiaBackupPolicyModal
        open={showPolicyModal}
        onOpenChange={setShowPolicyModal}
        onPolicyUpdated={handlePolicyUpdated}
      />
    </>
  )
}


