'use client'

import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Card } from '@/components/ui/serverstatscard'
import StatWithChartBackground from './StatWithChartBackground'
import { toast } from 'sonner'

// Format bytes to human-readable format
const bytesToString = (bytes: number) => {
  if (bytes === undefined || bytes === null || isNaN(bytes) || bytes <= 0) {
    return '0 Bytes'
  }

  const k = 1024
  const sizes = ['Bytes', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  if (!isFinite(i) || i < 0 || i >= sizes.length) {
    return '0 Bytes'
  }

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(0))} ${sizes[i]}`
}

// Format uptime to human-readable format (handling milliseconds)
const formatUptime = (uptimeInMs: number) => {
  if (uptimeInMs <= 0) return '0s'

  // Convert milliseconds to seconds
  const uptimeInSeconds = Math.floor(uptimeInMs / 1000)

  const days = Math.floor(uptimeInSeconds / 86400)
  const hours = Math.floor((uptimeInSeconds % 86400) / 3600)
  const minutes = Math.floor((uptimeInSeconds % 3600) / 60)
  const seconds = Math.floor(uptimeInSeconds % 60)

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`
  } else if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`
  } else if (minutes > 0) {
    return `${minutes}m ${seconds}s`
  } else {
    return `${seconds}s`
  }
}

// Format memory value with appropriate units (MB or GB)
const formatMemory = (mbValue: number) => {
  if (mbValue < 1024) {
    return `${Math.round(mbValue)} MiB`
  } else {
    return `${(mbValue / 1024).toFixed(1)} GiB`
  }
}

// Stats item component
const StatsItem = ({
  label,
  children,
  className = '',
}: {
  label: string | React.ReactNode
  children: React.ReactNode
  className?: string
}) => (
  <div className={`p-4 pr-0 ${className}`}>
    <div className="text-sm font-medium text-primary mb-1">{label}</div>
    {children}
  </div>
)

// Type for server stats data
interface ServerStatsData {
  state?: string
  cpu_absolute?: number
  memory_bytes?: number
  memory_limit_bytes?: number
  disk_bytes?: number
  network?: {
    rx_bytes?: number
    tx_bytes?: number
  }
  uptime?: number
}

// Type for server allocation
interface ServerAllocation {
  is_default: boolean
  ip: string
  port: number
}

export default function ServerStatusCard() {
  const { server, isConnected, status } = useServerStore()
  const { addListener, removeListener } = useWebSocketStore()
  // State for server stats
  const [stats, setStats] = useState({
    state: 'connecting',
    cpu: 0,
    memory: 0,
    memoryLimit: 0,
    diskBytes: 0,
    networkRx: 0,
    networkTx: 0,
    uptime: 0,
  })

  // Reset stats when server changes
  useEffect(() => {
    if (server?.uuid) {
      console.log('[DEBUG] Server changed, resetting stats for:', server.uuid)
      setStats({
        state: 'connecting',
        cpu: 0,
        memory: 0,
        memoryLimit: 0,
        diskBytes: 0,
        networkRx: 0,
        networkTx: 0,
        uptime: 0,
      })
    }
  }, [server?.uuid])

  // Update stats when server status is known but stats are still connecting
  useEffect(() => {
    if (stats.state === 'connecting' && status && isConnected) {
      console.log(
        '[DEBUG] WebSocket connected but server status is',
        status,
        '- updating stats'
      )
      setStats((prev) => ({
        ...prev,
        state: status,
      }))
    }
  }, [stats.state, status, isConnected])

  // Effect to listen for stats events
  useEffect(() => {
    const handleStats = (data: unknown[]) => {
      try {
        // Parse the data
        let values: ServerStatsData
        try {
          values = typeof data[0] === 'string' ? JSON.parse(data[0]) : data[0]
        } catch (e) {
          console.error('Failed to parse stats data:', e)
          return
        }

        // Update stats
        setStats({
          state: values.state || 'offline',
          cpu: values.cpu_absolute || 0,
          memory: Math.floor((values.memory_bytes || 0) / 1024 / 1024) || 0, // Convert to MiB
          memoryLimit:
            Math.floor((values.memory_limit_bytes || 0) / 1024 / 1024) || 0, // Convert to MiB
          diskBytes: values.disk_bytes || 0,
          networkRx: values.network?.rx_bytes || 0,
          networkTx: values.network?.tx_bytes || 0,
          uptime: values.uptime || 0,
        })
      } catch (error) {
        console.error('Error processing stats data:', error)
      }
    }

    // Register listener regardless of server status
    addListener('stats', handleStats)

    // Cleanup
    return () => {
      removeListener('stats', handleStats)
    }
  }, [addListener, removeListener])

  // Get limits from server or from received stats
  const memoryLimit = server?.limits?.memory || stats.memoryLimit || 1000 // in MB
  const cpuLimit = server?.limits?.cpu || Infinity // percentage
  const diskLimit = server?.limits?.disk || 1000 // in MB

  // Convert disk bytes to MB for comparison with limit
  const diskMB = stats.diskBytes / 1024 / 1024

  // Get state color and style based on server state
  const getStateDetails = () => {
    // Use the server store status as the primary source of truth
    const currentStatus = status || stats.state

    // Only show "Connecting..." if we don't have a definitive status and are trying to connect,
    // OR if stats are still in 'connecting' state (which means we just switched servers)
    if ((!status && !isConnected) || stats.state === 'connecting') {
      return {
        dotColor: 'bg-muted-foreground',
        textColor: 'text-muted-foreground',
        label: 'Connecting...',
      }
    }

    switch (currentStatus) {
      case 'running':
        return {
          dotColor: 'bg-green-500',
          textColor: 'text-green-500',
          label: 'Running',
        }
      case 'starting':
        return {
          dotColor: 'bg-yellow-500',
          textColor: 'text-yellow-500',
          label: 'Starting',
        }
      case 'stopping':
        return {
          dotColor: 'bg-yellow-500',
          textColor: 'text-yellow-500',
          label: 'Stopping',
        }
      case 'offline':
        return {
          dotColor: 'bg-red-500',
          textColor: 'text-red-500',
          label: 'Offline',
        }
      case 'restoring_backup':
        return {
          dotColor: 'bg-yellow-500',
          textColor: 'text-yellow-500',
          label: 'Restoring Backup',
        }
      default:
        return {
          dotColor: 'bg-red-500',
          textColor: 'text-red-500',
          label: 'Offline',
        }
    }
  }

  const stateDetails = getStateDetails()

  // Get default allocation IP:port
  const getDefaultIpPort = () => {
    if (!server?.allocations) return ''
    const defaultAllocation = server.allocations.find(
      (allocation: ServerAllocation) => allocation.is_default
    )
    if (defaultAllocation) {
      return `${defaultAllocation.ip}:${defaultAllocation.port}`
    }
    return ''
  }

  const defaultIpPort = getDefaultIpPort()

  return (
    <Card className="col-span-10 shadow-none py-0">
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6">
        {/* State Column */}
        <StatsItem
          label={
            <div className="flex items-center">
              State
              {defaultIpPort && (
                <span
                  className="ml-1 text-xs text-muted-foreground hover:text-primary transition-colors cursor-pointer select-none"
                  onClick={() => {
                    navigator.clipboard.writeText(defaultIpPort)
                    toast.success(`Copied ${defaultIpPort} to clipboard`)
                  }}
                  title="Click to copy IP:port"
                >
                  ({defaultIpPort})
                </span>
              )}
            </div>
          }
          className="border-0 border-r border-b xl:border-b-0 border-border"
        >
          <div className="flex items-center overflow-hidden whitespace-nowrap">
            <div
              className={`w-2 h-2 mr-2 rounded-full flex-shrink-0 ${stateDetails.dotColor}`}
            ></div>
            <div
              className={`text-lg font-semibold capitalize truncate ${stateDetails.textColor}`}
            >
              {stateDetails.label}
            </div>
          </div>
        </StatsItem>

        {/* CPU Column */}
        <StatWithChartBackground
          statType="cpu"
          borderClasses="border-0 border-r-0 md:border-r border-b xl:border-b-0 border-border"
        >
          <div className="text-sm font-medium text-primary mb-1">CPU</div>
          <div className="flex items-baseline overflow-hidden whitespace-nowrap">
            <span className="text-lg font-semibold text-primary flex-shrink-0">
              {stats.cpu.toFixed(2)}%
            </span>
            <span className="ml-1 font-semibold text-xs text-muted-foreground truncate">
              / {cpuLimit === Infinity ? '∞' : `${cpuLimit}%`}
            </span>
          </div>
        </StatWithChartBackground>

        {/* Memory Column */}
        <StatWithChartBackground
          statType="memory"
          borderClasses="border-0 border-r md:border-r-0 lg:border-r-0 xl:border-r border-b xl:border-b-0 border-border"
        >
          <div className="text-sm font-medium text-primary mb-1">Memory</div>
          <div className="flex items-baseline overflow-hidden whitespace-nowrap">
            <span className="text-lg font-semibold text-primary flex-shrink-0">
              {formatMemory(stats.memory)}
            </span>
            <span className="ml-1 font-semibold text-xs text-muted-foreground truncate">
              / {formatMemory(memoryLimit)}
            </span>
          </div>
        </StatWithChartBackground>

        {/* Disk Usage */}
        <StatsItem
          label="Disk"
          className="border-0 border-r-0 md:border-r border-b sm:border-b md:border-b-0 xl:border-b-0 border-border"
        >
          <div className="flex items-baseline overflow-hidden whitespace-nowrap">
            <span className="text-lg font-semibold text-primary flex-shrink-0">
              {formatMemory(diskMB)}
            </span>
            <span className="ml-1 font-semibold text-xs text-muted-foreground truncate">
              / {formatMemory(diskLimit)}
            </span>
          </div>
        </StatsItem>

        {/* Network Stats (Combined) */}
        <StatWithChartBackground
          statType="network"
          borderClasses="border-0 border-r sm:border-b-0 md:border-b-0 xl:border-b-0 border-border"
        >
          <div className="text-sm font-medium text-primary mb-1">Network</div>
          <div className="flex space-x-4 items-center whitespace-nowrap overflow-hidden">
            <div className="flex items-center flex-shrink-0">
              <ArrowDown className="h-3 w-3 mr-1 text-yellow-500 flex-shrink-0" />
              <span className="text-sm font-medium text-primary">
                {bytesToString(stats.networkRx)}
              </span>
            </div>
            <div className="flex items-center flex-shrink-0">
              <ArrowUp className="h-3 w-3 mr-1 text-blue-500 flex-shrink-0" />
              <span className="text-sm font-medium text-primary">
                {bytesToString(stats.networkTx)}
              </span>
            </div>
          </div>
        </StatWithChartBackground>

        {/* Uptime Column */}
        <StatsItem label="Uptime" className="border-0">
          <div className="text-lg font-semibold text-foreground overflow-hidden whitespace-nowrap truncate">
            {formatUptime(stats.uptime)}
          </div>
        </StatsItem>
      </div>
    </Card>
  )
}
