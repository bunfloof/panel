'use client'

import { use, useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { Badge } from '@/components/ui/badge'

// Type for server stats
interface ServerStats {
  memory: {
    current: number
    max: number
  }
  cpu: {
    current: number
    max: number
  }
  disk: {
    current: number
    max: number
  }
  uptime: number
  state: string
}

export default function ServerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const unwrappedParams = use(params)
  const serverId = unwrappedParams.id

  // Get server state from store
  const { server, status, isConnected } = useServerStore()
  const { addListener, removeListener } = useWebSocketStore()

  // Add local state for stats
  const [stats, setStats] = useState<ServerStats>({
    memory: { current: 0, max: 0 },
    cpu: { current: 0, max: 100 },
    disk: { current: 0, max: 0 },
    uptime: 0,
    state: 'offline',
  })

  // Listen for stats updates
  useEffect(() => {
    const handleStats = (args: unknown[]) => {
      try {
        // Check if args exists and has at least one element
        if (!args || !Array.isArray(args) || args.length === 0) {
          return
        }

        // Parse the JSON string from the first element of args
        let statsData

        if (typeof args[0] === 'string') {
          try {
            statsData = JSON.parse(args[0])
          } catch (err) {
            console.error('[DEBUG] Error parsing stats JSON:', err)
            return
          }
        } else if (typeof args[0] === 'object') {
          statsData = args[0]
        } else {
          return
        }

        // Update stats state
        if (statsData) {
          setStats({
            memory: {
              current: statsData.memory_bytes || 0,
              max: statsData.memory_limit_bytes || 0,
            },
            cpu: {
              current: statsData.cpu_absolute || 0,
              max: 100,
            },
            disk: {
              current: statsData.disk_bytes || 0,
              max: statsData.disk_limit_bytes || statsData.disk_bytes * 2 || 1,
            },
            uptime: statsData.uptime || 0,
            state: statsData.state || 'unknown',
          })
        }
      } catch (error) {
        console.error('[DEBUG] Error processing stats data:', error)
      }
    }

    // Register listener for stats events
    addListener('stats', handleStats)
    addListener('stat', handleStats)

    return () => {
      removeListener('stats', handleStats)
      removeListener('stat', handleStats)
    }
  }, [addListener, removeListener])

  // Format values for display
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatUptime = (seconds: number) => {
    if (seconds === 0) return 'N/A'

    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)

    let result = ''
    if (days > 0) result += days + 'd '
    if (hours > 0) result += hours + 'h '
    if (minutes > 0) result += minutes + 'm '
    if (result === '') result = 'Just started'

    return result.trim()
  }

  // Status badge color
  const getStatusColor = () => {
    if (!isConnected) return 'bg-gray-400'

    switch (status) {
      case 'running':
        return 'bg-green-500'
      case 'starting':
        return 'bg-yellow-500'
      case 'stopping':
        return 'bg-orange-500'
      case 'offline':
        return 'bg-red-500'
      default:
        return 'bg-gray-400'
    }
  }

  // Status text
  const getStatusText = () => {
    if (!isConnected) return 'Disconnected'
    return status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown'
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">
          {server?.name || `Server ${serverId}`}
        </h1>
        <Badge
          className={`${getStatusColor()} text-white px-3 py-1 text-sm rounded-full`}
        >
          {getStatusText()}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Server Information */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Server Information</h2>

          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-500">Server ID:</span>
              <span className="font-medium">{serverId}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Name:</span>
              <span className="font-medium">{server?.name || 'N/A'}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Description:</span>
              <span className="font-medium">
                {server?.description || 'N/A'}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Status:</span>
              <span
                className={`font-medium ${
                  status === 'running' ? 'text-green-500' : 'text-gray-700'
                }`}
              >
                {getStatusText()}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Uptime:</span>
              <span className="font-medium">{formatUptime(stats.uptime)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-500">Connection:</span>
              <span
                className={`font-medium ${
                  isConnected ? 'text-green-500' : 'text-red-500'
                }`}
              >
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Resource Usage */}
        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Resource Usage</h2>

          <div className="space-y-4">
            {/* CPU Usage */}
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-500">CPU Usage:</span>
                <span className="font-medium">
                  {stats.cpu.current.toFixed(2)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full"
                  style={{ width: `${Math.min(stats.cpu.current, 100)}%` }}
                ></div>
              </div>
            </div>

            {/* Memory Usage */}
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-500">Memory Usage:</span>
                <span className="font-medium">
                  {formatBytes(stats.memory.current)} /{' '}
                  {formatBytes(stats.memory.max)}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full"
                  style={{
                    width:
                      stats.memory.max === 0
                        ? '0%'
                        : `${Math.min(
                            (stats.memory.current / stats.memory.max) * 100,
                            100
                          )}%`,
                  }}
                ></div>
              </div>
            </div>

            {/* Disk Usage */}
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-500">Disk Usage:</span>
                <span className="font-medium">
                  {formatBytes(stats.disk.current)} /{' '}
                  {formatBytes(stats.disk.max)}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-yellow-500 h-2 rounded-full"
                  style={{
                    width:
                      stats.disk.max === 0
                        ? '0%'
                        : `${Math.min(
                            (stats.disk.current / stats.disk.max) * 100,
                            100
                          )}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Server State */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Server State</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 border rounded-lg">
            <h3 className="font-medium text-gray-500 mb-1">Installing</h3>
            <p className="text-xl font-semibold">
              {server?.isInstalling ? 'Yes' : 'No'}
            </p>
          </div>

          <div className="p-4 border rounded-lg">
            <h3 className="font-medium text-gray-500 mb-1">Transferring</h3>
            <p className="text-xl font-semibold">
              {server?.isTransferring ? 'Yes' : 'No'}
            </p>
          </div>

          <div className="p-4 border rounded-lg">
            <h3 className="font-medium text-gray-500 mb-1">Node Maintenance</h3>
            <p className="text-xl font-semibold">
              {server?.isNodeUnderMaintenance ? 'Yes' : 'No'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
