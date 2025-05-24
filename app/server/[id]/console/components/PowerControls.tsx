import { Button } from '@/components/ui/button'
import { useWebSocketStore } from '@/stores/websocketStore'
import { cn } from '@/lib/utils'

interface PowerControlsProps {
  status: string | null
  isNodeUnderMaintenance?: boolean
  className?: string
}

export default function PowerControls({
  status,
  isNodeUnderMaintenance,
  className,
}: PowerControlsProps) {
  const { sendPowerAction } = useWebSocketStore()
  const killable = status === 'stopping'
  console.log('status', status)
  return (
    <div className={cn('flex space-x-2 items-end justify-end', className)}>
      <Button
        variant="default"
        className="flex-1 md:flex-none"
        disabled={status !== 'offline' || isNodeUnderMaintenance}
        onClick={() => sendPowerAction('start')}
      >
        Start
      </Button>
      <Button
        variant="outline"
        className="flex-1 md:flex-none"
        disabled={!status || isNodeUnderMaintenance}
        onClick={() => sendPowerAction('restart')}
      >
        Restart
      </Button>
      <Button
        variant="destructive"
        className="flex-1 md:flex-none"
        disabled={status === 'offline' || isNodeUnderMaintenance}
        onClick={() => sendPowerAction(killable ? 'kill' : 'stop')}
      >
        {killable ? 'Kill' : 'Stop'}
      </Button>
    </div>
  )
}
