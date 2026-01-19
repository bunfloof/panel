'use client'

import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { Button } from '@/components/ui/button'
import { Play, Square, RotateCcw } from 'lucide-react'

export default function PowerRow() {
  const { status, server } = useServerStore()
  const { sendPowerAction } = useWebSocketStore()

  // Get status dot color and label
  const getStatusDetails = () => {
    switch (status) {
      case 'running':
        return { dotColor: 'bg-green-500', label: 'Online' }
      case 'starting':
        return { dotColor: 'bg-yellow-500', label: 'Starting' }
      case 'stopping':
        return { dotColor: 'bg-yellow-500', label: 'Stopping' }
      case 'offline':
        return { dotColor: 'bg-red-500', label: 'Offline' }
      default:
        return { dotColor: 'bg-gray-500', label: 'Unknown' }
    }
  }

  const handlePowerAction = (action: 'start' | 'stop' | 'restart' | 'kill') => {
    sendPowerAction(action)
  }

  const statusDetails = getStatusDetails()
  const killable = status === 'stopping'

  return (
    <tr className="bg-muted/50 border-b">
      <th className="p-4 text-left">
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${statusDetails.dotColor} shrink-0`}
          />
          <span className="font-semibold">{statusDetails.label}</span>
        </div>
      </th>
      <td className="px-4" colSpan={2}>
        <div className="overflow-x-auto">
          <div className="flex gap-2 min-w-fit flex-wrap sm:flex-nowrap">
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-600 text-white min-w-[70px] flex-1 sm:flex-none disabled:cursor-not-allowed disabled:pointer-events-auto"
              disabled={status !== 'offline' || server?.isNodeUnderMaintenance}
              onClick={() => handlePowerAction('start')}
            >
              <span className="truncate">Start</span>
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={status === 'offline' || server?.isNodeUnderMaintenance}
              onClick={() => handlePowerAction(killable ? 'kill' : 'stop')}
              className="min-w-[70px] flex-1 sm:flex-none disabled:cursor-not-allowed disabled:pointer-events-auto"
            >
              <span className="truncate">
                {killable ? 'Force Stop' : 'Stop'}
              </span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!status || server?.isNodeUnderMaintenance}
              onClick={() => handlePowerAction('restart')}
              className="min-w-[70px] flex-1 sm:flex-none disabled:cursor-not-allowed disabled:pointer-events-auto"
            >
              <span className="truncate">Restart</span>
            </Button>
          </div>
        </div>
      </td>
    </tr>
  )
}
