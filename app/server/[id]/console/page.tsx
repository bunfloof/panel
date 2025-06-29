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
  const { setLogsRequested } = useConsoleStore()
  const { isConnected, server, status } = useServerStore()

  // Reset logs requested flag when console page is mounted
  useEffect(() => {
    console.log('[DEBUG] Console page mounted, connection status:', isConnected)

    // When the page is mounted, reset the logsRequested flag
    // Note: We don't need to manually request logs here because the WebSocket store
    // automatically requests logs after successful authentication
    setLogsRequested(false)
  }, [setLogsRequested, isConnected])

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
