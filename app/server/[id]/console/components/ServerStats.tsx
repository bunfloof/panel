'use client'

import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'

interface ServerResourceStats {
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

export default function ServerStats() {
  const { status, isConnected } = useServerStore()
  const { addListener, removeListener } = useWebSocketStore()

  const [stats, setStats] = useState<ServerResourceStats>({
    memory: { current: 0, max: 0 },
    cpu: { current: 0, max: 100 }, // Set a default max of 100%
    disk: { current: 0, max: 0 },
    uptime: 0,
    state: 'offline',
  })

  useEffect(() => {
    console.log('[DEBUG] Setting up stats listener, connected:', isConnected)

    // Listen for stats updates
    const handleStats = (args: any) => {
      console.log('[DEBUG] Received stats data:', args)

      try {
        // Check if args exists and has at least one element
        if (!args || !Array.isArray(args) || args.length === 0) {
          console.log('[DEBUG] Invalid stats data format - empty args')
          return
        }

        // We need to parse the JSON string from the first element of args
        let statsData

        // Handle different formats that might be returned
        if (typeof args[0] === 'string') {
          // The server sends a JSON string as the first argument
          try {
            statsData = JSON.parse(args[0])
            console.log('[DEBUG] Successfully parsed stats data:', statsData)
          } catch (err) {
            console.error('[DEBUG] Error parsing stats JSON:', err)
            return
          }
        } else if (typeof args[0] === 'object') {
          // The server directly sends an object
          statsData = args[0]
        } else {
          console.log('[DEBUG] Unexpected stats data format:', typeof args[0])
          return
        }

        // Now use the parsed data
        if (statsData) {
          setStats({
            memory: {
              current: statsData.memory_bytes || 0,
              max: statsData.memory_limit_bytes || 0,
            },
            cpu: {
              current: statsData.cpu_absolute || 0,
              max: 100, // CPU is typically a percentage, max is 100
            },
            disk: {
              current: statsData.disk_bytes || 0,
              max: statsData.disk_limit_bytes || statsData.disk_bytes * 2 || 1, // If no limit is provided, assume 2x the current
            },
            uptime: statsData.uptime || 0,
            state: statsData.state || 'unknown',
          })
        }
      } catch (error) {
        console.error('[DEBUG] Error processing stats data:', error)
      }
    }

    // Register listener for both 'stats' and 'stat' events
    addListener('stats', handleStats)
    addListener('stat', handleStats) // Some implementations use singular

    // Cleanup
    return () => {
      removeListener('stats', handleStats)
      removeListener('stat', handleStats)
    }
  }, [addListener, removeListener, isConnected])

  // Format values for display
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatUptime = (seconds: number) => {
    if (seconds === 0) return 'Server Offline'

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

  // Server status should be based on stats.state
  const serverOffline =
    (stats.state !== 'running' && stats.state !== 'starting') || !isConnected

  return (
    <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
      {/* Memory Usage */}
      <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-500 text-sm font-medium">Memory</h3>
        <div className="mt-1">
          <div className="flex justify-between">
            <span className="text-gray-900 text-lg font-medium">
              {serverOffline ? 'N/A' : formatBytes(stats.memory.current)}
            </span>
            <span className="text-gray-500 text-sm">
              {serverOffline ? '' : `/ ${formatBytes(stats.memory.max)}`}
            </span>
          </div>
          <div className="mt-2 h-2 relative max-w-xl rounded-full overflow-hidden">
            <div className="w-full h-full bg-gray-200 absolute"></div>
            <div
              className="h-full bg-blue-500 absolute"
              style={{
                width:
                  serverOffline || stats.memory.max === 0
                    ? '0%'
                    : `${Math.min(
                        (stats.memory.current / stats.memory.max) * 100,
                        100
                      )}%`,
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* CPU Usage */}
      <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-500 text-sm font-medium">CPU</h3>
        <div className="mt-1">
          <div className="flex justify-between">
            <span className="text-gray-900 text-lg font-medium">
              {serverOffline ? 'N/A' : `${stats.cpu.current.toFixed(2)}%`}
            </span>
            <span className="text-gray-500 text-sm">
              {serverOffline ? '' : `/ ${stats.cpu.max}%`}
            </span>
          </div>
          <div className="mt-2 h-2 relative max-w-xl rounded-full overflow-hidden">
            <div className="w-full h-full bg-gray-200 absolute"></div>
            <div
              className="h-full bg-green-500 absolute"
              style={{
                width: serverOffline
                  ? '0%'
                  : `${Math.min(
                      (stats.cpu.current / stats.cpu.max) * 100,
                      100
                    )}%`,
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* Disk Usage */}
      <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-500 text-sm font-medium">Disk</h3>
        <div className="mt-1">
          <div className="flex justify-between">
            <span className="text-gray-900 text-lg font-medium">
              {serverOffline ? 'N/A' : formatBytes(stats.disk.current)}
            </span>
            <span className="text-gray-500 text-sm">
              {serverOffline ? '' : `/ ${formatBytes(stats.disk.max)}`}
            </span>
          </div>
          <div className="mt-2 h-2 relative max-w-xl rounded-full overflow-hidden">
            <div className="w-full h-full bg-gray-200 absolute"></div>
            <div
              className="h-full bg-yellow-500 absolute"
              style={{
                width:
                  serverOffline || stats.disk.max === 0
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

      {/* Uptime */}
      <div className="bg-gray-50 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-500 text-sm font-medium">Uptime</h3>
        <div className="mt-1">
          <span className="text-gray-900 text-lg font-medium">
            {serverOffline ? 'Server Offline' : formatUptime(stats.uptime)}
          </span>
        </div>
      </div>
    </div>
  )
}
