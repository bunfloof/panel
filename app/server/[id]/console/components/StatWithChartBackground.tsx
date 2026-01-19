'use client'

import { useEffect, useRef } from 'react'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useServerStore } from '@/stores/serverStore'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
} from 'chart.js'
import { Line } from 'react-chartjs-2'
import StreamingPlugin from '@robloche/chartjs-plugin-streaming'
import 'chartjs-adapter-date-fns'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  StreamingPlugin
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

// Type for chart data point
interface ChartDataPoint {
  x: number
  y: number
}

interface StatWithChartBackgroundProps {
  children: React.ReactNode
  statType: 'cpu' | 'memory' | 'network'
  borderClasses?: string
}

export default function StatWithChartBackground({
  children,
  statType,
  borderClasses = '',
}: StatWithChartBackgroundProps) {
  const { addListener, removeListener } = useWebSocketStore()
  const { server, status, isConnected } = useServerStore()
  const dataRef = useRef<ChartDataPoint[]>([])
  const dataNetworkRefRx = useRef<ChartDataPoint[]>([])
  const dataNetworkRefTx = useRef<ChartDataPoint[]>([])
  const latestValue = useRef(0)
  const networkValues = useRef({ rx: 0, tx: 0 })
  const previousNetwork = useRef({ rx: -1, tx: -1 })

  // Simple check if the server is truly offline
  const isOffline = status === 'offline' || !isConnected

  // Limits from server
  const memoryLimit = server?.limits?.memory || 1000
  const cpuLimit = server?.limits?.cpu || 100

  useEffect(() => {
    if (status === 'offline') {
      dataRef.current = []
      dataNetworkRefRx.current = []
      dataNetworkRefTx.current = []
    }
  }, [status])

  useEffect(() => {
    const handleStats = (data: unknown[]) => {
      if (isOffline) return

      try {
        let values: ServerStatsData
        try {
          values = typeof data[0] === 'string' ? JSON.parse(data[0]) : data[0]
        } catch (e) {
          console.error('Failed to parse stats data:', e)
          return
        }

        if (statType === 'cpu') {
          latestValue.current = values.cpu_absolute || 0
        } else if (statType === 'memory') {
          latestValue.current =
            Math.floor((values.memory_bytes || 0) / 1024 / 1024) || 0
        } else if (statType === 'network') {
          // Network calculations
          const rxRate =
            previousNetwork.current.rx < 0
              ? 0
              : Math.max(
                  0,
                  (values.network?.rx_bytes || 0) - previousNetwork.current.rx
                )
          const txRate =
            previousNetwork.current.tx < 0
              ? 0
              : Math.max(
                  0,
                  (values.network?.tx_bytes || 0) - previousNetwork.current.tx
                )

          networkValues.current = { rx: rxRate, tx: txRate }

          // Update previous network values
          previousNetwork.current = {
            rx: values.network?.rx_bytes || 0,
            tx: values.network?.tx_bytes || 0,
          }
        }
      } catch (error) {
        console.error('Error processing stats data:', error)
      }
    }

    // Register listener
    addListener('stats', handleStats)

    // Cleanup
    return () => {
      removeListener('stats', handleStats)
    }
  }, [addListener, removeListener, isOffline, statType])

  let chartData = {
    datasets: [
      {
        fill: true,
        data: dataRef.current,
        borderColor: 'rgba(16, 185, 129, 0)', // invisible border
        backgroundColor: 'rgba(16, 185, 129, 0.15)', // very light green
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: { enabled: false },
    },
    scales: {
      x: {
        type: 'realtime' as const,
        display: false,
        realtime: {
          duration: 20000,
          refresh: 1000,
          delay: 1000,
          frameRate: 30,
          pause: false,
          onRefresh: () => {
            if (isOffline) return

            if (statType === 'network') {
              dataNetworkRefRx.current.push({
                x: Date.now(),
                y: networkValues.current.rx,
              })
              dataNetworkRefTx.current.push({
                x: Date.now(),
                y: networkValues.current.tx,
              })
            } else {
              dataRef.current.push({
                x: Date.now(),
                y: latestValue.current,
              })
            }
          },
        },
        grid: { display: false },
        ticks: { display: false },
        border: { display: false },
      },
      y: {
        display: false,
        min: 0,
        max:
          statType === 'cpu'
            ? cpuLimit
            : statType === 'memory'
            ? memoryLimit
            : undefined,
        grid: { display: false },
        ticks: { display: false },
        border: { display: false },
      },
    },
    elements: {
      point: { radius: 0 },
      line: { tension: 0.3, borderWidth: 0 },
    },
    layout: {
      padding: 0,
    },
  } as const

  // Special configuration for network chart
  if (statType === 'network') {
    chartData = {
      datasets: [
        {
          fill: true,
          data: dataNetworkRefRx.current,
          borderColor: 'rgba(251, 191, 36, 0)', // invisible yellow
          backgroundColor: 'rgba(251, 191, 36, 0.15)', // very light yellow
        },
        {
          fill: true,
          data: dataNetworkRefTx.current,
          borderColor: 'rgba(59, 130, 246, 0)', // invisible blue
          backgroundColor: 'rgba(59, 130, 246, 0.15)', // very light blue
        },
      ],
    }
  }

  // Color variations based on stat type
  if (statType === 'cpu') {
    chartData.datasets[0].backgroundColor = 'rgba(59, 130, 246, 0.15)' // blue
  } else if (statType === 'memory') {
    chartData.datasets[0].backgroundColor = 'rgba(16, 185, 129, 0.15)' // green
  }

  return (
    <div
      className={`relative ${borderClasses} overflow-hidden`}
      style={{ height: '100%' }}
    >
      <div className="p-4 pr-0 relative">{children}</div>
      <div
        className="absolute bottom-0 h-16 w-full"
        style={{
          left: '0',
          right: '0',
          overflow: 'hidden',
          padding: 0,
          margin: 0,
        }}
      >
        <div className="h-full w-full">
          <Line
            data={chartData}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            options={chartOptions as any}
            style={{ padding: 0, margin: 0 }}
          />
        </div>
      </div>
    </div>
  )
}
