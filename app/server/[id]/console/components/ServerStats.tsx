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
  ChartOptions,
  ChartData,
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
import { Card } from '@/components/ui/serverstatscard'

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

// Type definitions
interface StatsData {
  cpu_absolute: number
  memory_bytes: number
  network: {
    rx_bytes: number
    tx_bytes: number
  }
}

interface ChartDataPoint {
  x: number
  y: number
}

interface LatestStats {
  cpu: number
  memory: number
  rxRate: number
  txRate: number
}

interface NetworkPrevious {
  rx: number
  tx: number
}

// Format bytes like Pterodactyl
const bytesToString = (bytes: number) => {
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
  const previous = useRef<NetworkPrevious>({ rx: -1, tx: -1 })

  // Refs to store chart data that persists through re-renders and state changes
  const cpuDataRef = useRef<ChartDataPoint[]>([])
  const memoryDataRef = useRef<ChartDataPoint[]>([])
  const networkInDataRef = useRef<ChartDataPoint[]>([])
  const networkOutDataRef = useRef<ChartDataPoint[]>([])

  // Latest stats values
  const latestStats = useRef<LatestStats>({
    cpu: 0,
    memory: 0,
    rxRate: 0,
    txRate: 0,
  })

  // Simple check if the server is truly offline (not starting or stopping)
  const isOffline = status === 'offline' || !isConnected

  // Common chart datasets - pull data from refs
  const cpuData: ChartData<'line'> = {
    datasets: [
      {
        fill: true,
        label: 'CPU',
        data: cpuDataRef.current,
        borderColor: 'rgba(59, 130, 246, 1)', // blue-500
        backgroundColor: 'rgba(59, 130, 246, 0.15)', // very light blue
      },
    ],
  }

  const memoryData: ChartData<'line'> = {
    datasets: [
      {
        fill: true,
        label: 'Memory',
        data: memoryDataRef.current,
        borderColor: 'rgba(16, 185, 129, 1)', // green-500
        backgroundColor: 'rgba(16, 185, 129, 0.15)', // very light green
      },
    ],
  }

  const networkData: ChartData<'line'> = {
    datasets: [
      {
        fill: true,
        label: 'Network In',
        data: networkInDataRef.current,
        borderColor: 'rgba(251, 191, 36, 1)', // yellow-400
        backgroundColor: 'rgba(251, 191, 36, 0.15)', // very light yellow
      },
      {
        fill: true,
        label: 'Network Out',
        data: networkOutDataRef.current,
        borderColor: 'rgba(59, 130, 246, 1)', // blue-500
        backgroundColor: 'rgba(59, 130, 246, 0.15)', // very light blue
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
  }, [status])

  // WebSocket listener setup
  useEffect(() => {
    const handleStats = (data: unknown[]) => {
      // Only process stats if server is not offline
      if (isOffline) return

      try {
        // Parse the data
        let values: StatsData
        try {
          values =
            typeof data[0] === 'string'
              ? JSON.parse(data[0])
              : (data[0] as StatsData)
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
  const createOnRefresh = (chartUpdateFn: () => void) => {
    return () => {
      if (isOffline) return // Don't add data if offline
      chartUpdateFn()
    }
  }

  // Chart options
  const cpuOptions: ChartOptions<'line'> = {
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
          title: (context) => formatTime(new Date(context[0].parsed.x)),
          label: (context) => `CPU: ${context.parsed.y.toFixed(2)}%`,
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
          onRefresh: createOnRefresh(() => {
            cpuDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.cpu,
            })
          }),
        },
        grid: {
          display: false,
        },
        border: { display: false },
        ticks: { display: false },
      },
      y: {
        max: cpuLimit,
        min: 0,
        grid: {
          display: true,
          color: 'oklch(0.8 0 0)',
          lineWidth: 1,
        },
        border: { display: false },
        ticks: {
          display: true,
          count: 3,
          color: 'oklch(0.8 0 0)',
          callback: (value) =>
            value === 0 ? '0.00%' : `${(value as number).toFixed(2)}%`,
        },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 2 },
    },
  }

  const memoryOptions: ChartOptions<'line'> = {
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
          title: (context) => formatTime(new Date(context[0].parsed.x)),
          label: (context) => `Memory: ${context.parsed.y.toFixed(0)} MiB`,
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
          onRefresh: createOnRefresh(() => {
            memoryDataRef.current.push({
              x: Date.now(),
              y: latestStats.current.memory,
            })
          }),
        },
        grid: {
          display: false,
        },
        border: { display: false },
        ticks: { display: false },
      },
      y: {
        suggestedMax: memoryLimit,
        min: 0,
        grid: {
          display: true,
          color: 'oklch(0.8 0 0)',
          lineWidth: 1,
        },
        border: { display: false },
        ticks: {
          display: true,
          count: 3,
          color: 'oklch(0.8 0 0)',
          callback: (value) => `${value} MiB`,
        },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 2 },
    },
  }

  const networkOptions: ChartOptions<'line'> = {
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
          title: (context) => formatTime(new Date(context[0].parsed.x)),
          label: (context) => {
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
          onRefresh: createOnRefresh(() => {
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
        grid: {
          display: false,
        },
        border: { display: false },
        ticks: { display: false },
      },
      y: {
        min: 0,
        grid: {
          display: true,
          color: 'oklch(0.8 0 0)',
          lineWidth: 1,
        },
        border: { display: false },
        ticks: {
          display: true,
          count: 3,
          color: 'oklch(0.8 0 0)',
          callback: (value) => {
            if (
              value === undefined ||
              value === null ||
              isNaN(value as number) ||
              value === 0
            ) {
              return '0 Bytes'
            }
            return bytesToString(value as number)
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
    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 lg:gap-6">
      {/* CPU Chart */}
      <Card className="bg-card shadow-none py-0 gap-0">
        <h3 className="text-primary font-medium mb-2 px-4 pt-4">CPU Load</h3>
        <div className="relative w-full" style={{ paddingBottom: '50%' }}>
          <div className="absolute inset-0 pl-1">
            <Line data={cpuData} options={cpuOptions} />
          </div>
        </div>
      </Card>

      {/* Memory Chart */}
      <Card className="bg-card shadow-none py-0 gap-0">
        <h3 className="text-primary font-medium mb-2 px-4 pt-4">Memory</h3>
        <div className="relative w-full" style={{ paddingBottom: '50%' }}>
          <div className="absolute inset-0 pl-1">
            <Line data={memoryData} options={memoryOptions} />
          </div>
        </div>
      </Card>

      {/* Network Chart */}
      <Card className="bg-card shadow-none py-0 gap-0">
        <div className="flex items-center justify-between mb-2 px-4 pt-4">
          <h3 className="text-primary font-medium">Network</h3>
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
          <div className="absolute inset-0 pl-1">
            <Line data={networkData} options={networkOptions} />
          </div>
        </div>
      </Card>
    </div>
  )
}
