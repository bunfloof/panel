'use client'

import { useEffect, useRef } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip as ChartTooltip,
  Filler,
  Legend,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ArrowDown, ArrowUp } from 'lucide-react'
import StreamingPlugin from '@robloche/chartjs-plugin-streaming'
import 'chartjs-adapter-date-fns'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ChartTooltip,
  Filler,
  Legend,
  StreamingPlugin
)

// Format bytes like Pterodactyl
const bytesToString = (bytes: number) => {
  // Log the value (for debugging)
  console.log('Formatting bytes value:', bytes, typeof bytes)

  // Handle all possible invalid cases
  if (bytes === undefined || bytes === null || isNaN(bytes) || bytes <= 0) {
    return '0 Bytes'
  }

  const k = 1024
  const sizes = ['Bytes', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  // Safety check to avoid any NaN or infinity
  if (!isFinite(i) || i < 0 || i >= sizes.length) {
    return '0 Bytes'
  }

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(0))} ${sizes[i]}`
}

// Format time
const formatTime = (date: Date) => {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function ServerStats() {
  const { server, status, isConnected } = useServerStore()
  const { addListener, removeListener } = useWebSocketStore()
  const memoryLimit = server?.limits?.memory || 1000
  const cpuLimit = server?.limits?.cpu || 100
  const previous = useRef<Record<'rx' | 'tx', number>>({ rx: -1, tx: -1 })

  // Refs to store chart data that persists through re-renders and state changes
  const cpuDataRef = useRef<any[]>([])
  const memoryDataRef = useRef<any[]>([])
  const networkInDataRef = useRef<any[]>([])
  const networkOutDataRef = useRef<any[]>([])

  // Latest stats values
  const latestStats = useRef({
    cpu: 0,
    memory: 0,
    rxRate: 0,
    txRate: 0,
  })

  // Simple check if the server is truly offline (not starting or stopping)
  const isOffline = status === 'offline' || !isConnected

  // Common chart datasets - pull data from refs
  const cpuData: any = {
    datasets: [
      {
        fill: true,
        label: 'CPU',
        data: cpuDataRef.current,
        borderColor: '#10B981', // tailwind: green-500
        backgroundColor: 'rgba(16, 185, 129, 0.5)', // tailwind: green-500 with opacity
      },
    ],
  }

  const memoryData: any = {
    datasets: [
      {
        fill: true,
        label: 'Memory',
        data: memoryDataRef.current,
        borderColor: '#3B82F6', // tailwind: blue-500
        backgroundColor: 'rgba(59, 130, 246, 0.5)', // tailwind: blue-500 with opacity
      },
    ],
  }

  const networkData: any = {
    datasets: [
      {
        fill: true,
        label: 'Network In',
        data: networkInDataRef.current,
        borderColor: '#FBBF24', // tailwind: yellow-400
        backgroundColor: 'rgba(251, 191, 36, 0.5)', // tailwind: yellow-400 with opacity
      },
      {
        fill: true,
        label: 'Network Out',
        data: networkOutDataRef.current,
        borderColor: '#3B82F6', // tailwind: blue-500
        backgroundColor: 'rgba(59, 130, 246, 0.5)', // tailwind: blue-500 with opacity
      },
    ],
  }

  // Special effect to clear data when server truly goes offline
  useEffect(() => {
    if (status === 'offline') {
      // Only clear the data when the server is actually offline
      // This preserves data during starting->running and running->stopping transitions
      cpuDataRef.current = []
      memoryDataRef.current = []
      networkInDataRef.current = []
      networkOutDataRef.current = []
    }
  }, [status === 'offline']) // Only run when offline state changes

  // WebSocket listener setup
  useEffect(() => {
    const handleStats = (data: any) => {
      // Only process stats if server is not offline
      if (isOffline) return

      try {
        // Parse the data
        let values
        try {
          values = typeof data[0] === 'string' ? JSON.parse(data[0]) : data[0]
        } catch (e) {
          console.error('Failed to parse stats data:', e)
          return
        }

        // Network calculations
        const rxRate =
          previous.current.rx < 0
            ? 0
            : Math.max(0, values.network.rx_bytes - previous.current.rx)
        const txRate =
          previous.current.tx < 0
            ? 0
            : Math.max(0, values.network.tx_bytes - previous.current.tx)

        // Update latest stats ref (used by the streaming charts)
        latestStats.current = {
          cpu: values.cpu_absolute,
          memory: Math.floor(values.memory_bytes / 1024 / 1024),
          rxRate,
          txRate,
        }

        // Update previous network values
        previous.current = {
          rx: values.network.rx_bytes,
          tx: values.network.tx_bytes,
        }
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
  }, [addListener, removeListener, isOffline])

  // Chart options - all use the same basic onRefresh that checks isOffline
  const createOnRefresh = (chartUpdateFn: (chart: any) => void) => {
    return (chart: any) => {
      if (isOffline) return // Don't add data if offline
      chartUpdateFn(chart)
    }
  }

  // Chart options
  const cpuOptions: any = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 2,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(31, 41, 55, 0.8)',
        callbacks: {
          title: (context: any) => formatTime(new Date(context[0].parsed.x)),
          label: (context: any) => `CPU: ${context.parsed.y.toFixed(2)}%`,
        },
      },
    },
    scales: {
      x: {
        type: 'realtime',
        realtime: {
          duration: 20000, // Display 20 seconds of data
          refresh: 1000, // Update every 1000ms
          delay: 1000, // Slight delay to ensure smooth animation
          frameRate: 30, // Higher frame rate for smoother animation
          pause: false, // Don't pause when chart is hovered
          onRefresh: createOnRefresh((chart) => {
            // Add directly to our persistent ref
            cpuDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.cpu,
            })
          }),
        },
        grid: { display: false },
        ticks: { display: false },
      },
      y: {
        max: cpuLimit,
        min: 0,
        grid: {
          display: true,
          color: '#9CA3AF',
          lineWidth: 1,
        },
        ticks: {
          display: true,
          count: 3,
          color: '#E5E7EB',
          callback: (value: any) =>
            value === 0 ? '0.00%' : `${value.toFixed(2)}%`,
        },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 2 },
    },
  }

  const memoryOptions: any = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 2,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(31, 41, 55, 0.8)',
        callbacks: {
          title: (context: any) => formatTime(new Date(context[0].parsed.x)),
          label: (context: any) => `Memory: ${context.parsed.y.toFixed(0)} MiB`,
        },
      },
    },
    scales: {
      x: {
        type: 'realtime',
        realtime: {
          duration: 20000,
          refresh: 1000,
          delay: 1000,
          frameRate: 30,
          pause: false,
          onRefresh: createOnRefresh((chart) => {
            // Add directly to our persistent ref
            memoryDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.memory,
            })
          }),
        },
        grid: { display: false },
        ticks: { display: false },
      },
      y: {
        suggestedMax: memoryLimit,
        min: 0,
        grid: {
          display: true,
          color: '#9CA3AF',
          lineWidth: 1,
        },
        ticks: {
          display: true,
          count: 3,
          color: '#E5E7EB',
          callback: (value: any) => `${value} MiB`,
        },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 2 },
    },
  }

  const networkOptions: any = {
    responsive: true,
    maintainAspectRatio: true,
    aspectRatio: 2,
    plugins: {
      legend: { display: false },
      tooltip: {
        enabled: true,
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(31, 41, 55, 0.8)',
        callbacks: {
          title: (context: any) => formatTime(new Date(context[0].parsed.x)),
          label: (context: any) => {
            const label = context.dataset.label || ''
            return `${label}: ${bytesToString(context.parsed.y)}`
          },
        },
      },
    },
    scales: {
      x: {
        type: 'realtime',
        realtime: {
          duration: 20000,
          refresh: 1000,
          delay: 1000,
          frameRate: 30,
          pause: false,
          onRefresh: createOnRefresh((chart) => {
            // Add directly to our persistent refs
            networkInDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.rxRate,
            })
            networkOutDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.txRate,
            })
          }),
        },
        grid: { display: false },
        ticks: { display: false },
      },
      y: {
        min: 0,
        grid: {
          display: true,
          color: '#9CA3AF',
          lineWidth: 1,
        },
        ticks: {
          display: true,
          count: 3,
          color: '#E5E7EB',
          callback: (value: any) => {
            // Ensure we always return "0 Bytes" for anything that's not a valid number
            if (
              value === undefined ||
              value === null ||
              isNaN(value) ||
              value === 0
            ) {
              return '0 Bytes'
            }
            return bytesToString(value)
          },
        },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 2 },
    },
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-4">
      {/* CPU Chart */}
      <div className="bg-gray-700 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-100 font-medium mb-2">CPU Load</h3>
        <div className="relative w-full" style={{ paddingBottom: '50%' }}>
          <div className="absolute inset-0">
            <Line data={cpuData} options={cpuOptions} />
          </div>
        </div>
      </div>

      {/* Memory Chart */}
      <div className="bg-gray-700 rounded-lg p-4 shadow-sm">
        <h3 className="text-gray-100 font-medium mb-2">Memory</h3>
        <div className="relative w-full" style={{ paddingBottom: '50%' }}>
          <div className="absolute inset-0">
            <Line data={memoryData} options={memoryOptions} />
          </div>
        </div>
      </div>

      {/* Network Chart */}
      <div className="bg-gray-700 rounded-lg p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-gray-100 font-medium">Network</h3>
          <div className="flex items-center gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center">
                    <ArrowDown className="h-4 w-4 text-yellow-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Inbound</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center">
                    <ArrowUp className="h-4 w-4 text-blue-500" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Outbound</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
        <div className="relative w-full" style={{ paddingBottom: '50%' }}>
          <div className="absolute inset-0">
            <Line data={networkData} options={networkOptions} />
          </div>
        </div>
      </div>
    </div>
  )
}
