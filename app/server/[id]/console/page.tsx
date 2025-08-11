'use client'

import { useEffect } from 'react'
import ConsoleClient from './components/ConsoleClient'
import ServerStats from './components/ServerStats'
import PowerControls from './components/PowerControls'
import ServerStatusCard from './components/ServerStatusCard'
import EulaModal from './components/EulaModal'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore } from '@/stores/serverStore'

export default function ConsolePage() {
  const { requestLogs, setLogsRequested } = useConsoleStore()
  const { isConnected, server, status } = useServerStore()

  // Request logs when console page is mounted (for navigation back to console)
  useEffect(() => {
    console.log('[DEBUG] Console page mounted, connection status:', isConnected)

    // Reset the logsRequested flag when page mounts
    setLogsRequested(false)

    // If WebSocket is already connected (e.g., navigating back to console page),
    // we need to request logs since the terminal component was recreated
    // Note: On initial page load, the WebSocket store will handle log requests after auth
    if (isConnected) {
      console.log(
        '[DEBUG] Already connected, requesting logs for console page mount'
      )
      requestLogs()
    }
  }, [isConnected, requestLogs, setLogsRequested])

  const { isNodeUnderMaintenance } = server || {}

  return (
    <div className="p-6 bg container mx-auto transition-all">
      <div className="grid grid-cols-10 gap-6">
        <ServerStatusCard />
        <div className="flex flex-col col-span-10 space-y-2">
          <PowerControls
            status={status}
            isNodeUnderMaintenance={isNodeUnderMaintenance}
          />
          <div className="-mx-6 sm:-mx-0">
            <ConsoleClient />
          </div>
        </div>

        {/* Performance Charts */}
        <div className="flex flex-col col-span-10">
          <ServerStats />
        </div>
      </div>

      {/* EULA Modal */}
      <EulaModal />
    </div>
  )
}
