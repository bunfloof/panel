'use client'

import { useState, useEffect } from 'react'
import {
  Power,
  Square,
  RotateCcw,
  Cpu,
  MemoryStick,
  HardDrive,
  Users,
  Settings,
  Loader2,
} from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useExtendedServerStore } from '@/stores/extendedServerStore'
import { useMinecraftPingStore } from '@/stores/minecraftPingStore'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import MinecraftPingPreferencesModal from './MinecraftPingPreferencesModal'

// Server stats interface
interface ServerStats {
  state: string
  cpu: number
  memory: number
  memoryLimit: number
  diskBytes: number
  networkRx: number
  networkTx: number
  uptime: number
}

// Raw stats data interface from WebSocket
interface RawStatsData {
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

// Format bytes to human-readable format
const formatBytes = (bytes: number) => {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export default function ServerInfoSection() {
  const [stats, setStats] = useState<ServerStats>({
    state: 'connecting',
    cpu: 0,
    memory: 0,
    memoryLimit: 0,
    diskBytes: 0,
    networkRx: 0,
    networkTx: 0,
    uptime: 0,
  })
  const [pingPrefsOpen, setPingPrefsOpen] = useState(false)

  const { server, status, isConnected } = useServerStore()
  const { sendPowerAction, sendCommand, addListener, removeListener } =
    useWebSocketStore()
  const { isMinecraftNest } = useExtendedServerStore()
  const {
    playerCount,
    maxPlayers,
    isPingDisabled,
    isLoadingPlayers,
    pingMethod,
    connect: connectPing,
    disconnect: disconnectPing,
    parseMulticraftOutput,
    startMulticraftPing,
    stopMulticraftPing,
  } = useMinecraftPingStore()

  const isMinecraft = isMinecraftNest()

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

  // Connect to Minecraft ping WebSocket when it's a Minecraft server (websocket mode)
  useEffect(() => {
    if (!isMinecraft || !server?.allocations?.length) {
      return
    }

    // Only connect via dedicated websocket if using websocket mode
    if (pingMethod !== 'websocket') {
      return
    }

    // Get the default allocation or first one
    const defaultAllocation = server.allocations.find((a) => a.is_default)
    const allocation = defaultAllocation || server.allocations[0]

    // Use the actual IP (not alias) for pinging
    const pingAddress = allocation.ip
    const pingPort = allocation.port

    connectPing(pingAddress, pingPort)

    return () => {
      console.log('[MinecraftPing] Disconnecting - component cleanup')
      disconnectPing()
    }
  }, [
    isMinecraft,
    server?.allocations,
    server?.uuid,
    pingMethod,
    connectPing,
    disconnectPing,
  ])

  // Multicraft ping mode - listen for console output and send list command
  useEffect(() => {
    if (!isMinecraft || pingMethod !== 'multicraft') {
      return
    }

    // Listen for console output to parse player list
    const handleConsoleOutput = (data: unknown) => {
      if (Array.isArray(data) && data.length > 0) {
        const output = typeof data[0] === 'string' ? data[0] : String(data[0])
        // Check if this is a list command response
        if (output.includes('players online')) {
          parseMulticraftOutput(output)
        }
      }
    }

    addListener('console output', handleConsoleOutput)

    // Start the multicraft ping interval
    const isServerOnline = () => status === 'running'
    startMulticraftPing(sendCommand, isServerOnline)

    return () => {
      removeListener('console output', handleConsoleOutput)
      stopMulticraftPing()
    }
  }, [
    isMinecraft,
    pingMethod,
    status,
    addListener,
    removeListener,
    sendCommand,
    parseMulticraftOutput,
    startMulticraftPing,
    stopMulticraftPing,
  ])

  // Listen for server stats updates
  useEffect(() => {
    const handleStats = (data: unknown[]) => {
      try {
        let values: RawStatsData
        try {
          values = typeof data[0] === 'string' ? JSON.parse(data[0]) : data[0]
        } catch (e) {
          console.error('Failed to parse stats data:', e)
          return
        }

        setStats({
          state: values.state || 'offline',
          cpu: values.cpu_absolute || 0,
          memory: Math.floor((values.memory_bytes || 0) / 1024 / 1024) || 0,
          memoryLimit:
            Math.floor((values.memory_limit_bytes || 0) / 1024 / 1024) || 0,
          diskBytes: values.disk_bytes || 0,
          networkRx: values.network?.rx_bytes || 0,
          networkTx: values.network?.tx_bytes || 0,
          uptime: values.uptime || 0,
        })
      } catch (error) {
        console.error('Error processing stats data:', error)
      }
    }

    addListener('stats', handleStats)
    return () => removeListener('stats', handleStats)
  }, [addListener, removeListener])

  // Get server status details
  const getStatusDetails = () => {
    // Use the server store status as the primary source of truth
    const currentStatus = status || stats.state

    // Only show "Connecting..." if we don't have a definitive status and are trying to connect,
    // OR if stats are still in 'connecting' state (which means we just switched servers)
    if ((!status && !isConnected) || stats.state === 'connecting') {
      return {
        dotColor: 'bg-gray-500',
        label: 'Connecting...',
      }
    }

    switch (currentStatus) {
      case 'running':
        return {
          dotColor: 'bg-green-500',
          label: 'Running',
        }
      case 'starting':
        return {
          dotColor: 'bg-yellow-500',
          label: 'Starting',
        }
      case 'stopping':
        return {
          dotColor: 'bg-yellow-500',
          label: 'Stopping',
        }
      case 'offline':
        return {
          dotColor: 'bg-red-500',
          label: 'Offline',
        }
      case 'restoring_backup':
        return {
          dotColor: 'bg-yellow-500',
          label: 'Restoring Backup',
        }
      default:
        return {
          dotColor: 'bg-red-500',
          label: 'Offline',
        }
    }
  }

  // Get server IP
  const getServerIP = () => {
    if (!server?.allocations?.length) return 'N/A'
    const defaultAllocation = server.allocations.find((a) => a.is_default)
    if (defaultAllocation) {
      return `${defaultAllocation.ip_alias || defaultAllocation.ip}:${
        defaultAllocation.port
      }`
    }
    return `${server.allocations[0].ip}:${server.allocations[0].port}`
  }

  // Power control handlers
  const handlePowerAction = (action: 'start' | 'stop' | 'restart' | 'kill') => {
    sendPowerAction(action)
  }

  if (!server) return null

  const statusDetails = getStatusDetails()

  return (
    <div className="p-4 border-b border-sidebar-border bg-sidebar">
      {/* Server Name and Status */}
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-2 h-2 rounded-full ${statusDetails.dotColor}`} />
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sidebar-foreground truncate">
            {server.name}
          </h3>
          <p
            className="text-xs text-muted-foreground hover:text-primary transition-colors cursor-pointer select-none"
            onClick={() => {
              const serverIP = getServerIP()
              if (serverIP !== 'N/A') {
                navigator.clipboard.writeText(serverIP)
                toast.success(`Copied ${serverIP} to clipboard`)
              }
            }}
            title="Click to copy IP:port"
          >
            {getServerIP()}
          </p>
        </div>
      </div>

      {/* Compact Stats with Inline Icons */}
      <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
        <div className="flex items-center gap-1">
          <Cpu className="w-3 h-3 text-muted-foreground" />
          <span className="font-medium">{stats.cpu.toFixed(1)}%</span>
        </div>
        <div className="flex items-center gap-1">
          <MemoryStick className="w-3 h-3 text-muted-foreground" />
          <span className="font-medium">{stats.memory} MB</span>
        </div>
        <div className="flex items-center gap-1">
          <HardDrive className="w-3 h-3 text-muted-foreground" />
          <span className="font-medium">{formatBytes(stats.diskBytes)}</span>
        </div>
        {isMinecraft && (
          <div className="flex items-center gap-1">
            <Users className="w-3 h-3 text-muted-foreground" />
            <span className="font-medium">
              {isPingDisabled || status !== 'running' ? (
                '--'
              ) : isLoadingPlayers ? (
                <Loader2 className="w-3 h-3 animate-spin inline" />
              ) : (
                `${playerCount}/${maxPlayers}`
              )}
            </span>
            <button
              onClick={() => setPingPrefsOpen(true)}
              className="p-0.5 -mr-0.5 rounded hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-foreground transition-colors cursor-pointer"
              title="Ping settings"
            >
              <Settings className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Power Controls */}
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 h-7 text-xs"
          disabled={status !== 'offline' || server.isNodeUnderMaintenance}
          onClick={() => handlePowerAction('start')}
        >
          <Power className="w-3 h-3" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1 h-7 text-xs"
          disabled={!status || server.isNodeUnderMaintenance}
          onClick={() => handlePowerAction('restart')}
        >
          <RotateCcw className="w-3 h-3" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1 h-7 text-xs"
          disabled={status === 'offline' || server.isNodeUnderMaintenance}
          onClick={() =>
            handlePowerAction(status === 'stopping' ? 'kill' : 'stop')
          }
        >
          <Square className="w-3 h-3" />
        </Button>
      </div>

      {/* Minecraft Ping Preferences Modal */}
      {isMinecraft && server.allocations && server.allocations.length > 0 && (
        <MinecraftPingPreferencesModal
          open={pingPrefsOpen}
          onOpenChange={setPingPrefsOpen}
          address={
            (
              server.allocations.find((a) => a.is_default) ||
              server.allocations[0]
            )?.ip || ''
          }
          port={
            (
              server.allocations.find((a) => a.is_default) ||
              server.allocations[0]
            )?.port || 25565
          }
        />
      )}
    </div>
  )
}
