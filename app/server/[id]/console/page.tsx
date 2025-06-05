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

  // Request logs whenever the console page is mounted
  useEffect(() => {
    console.log('[DEBUG] Console page mounted, connection status:', isConnected)

    // When the page is mounted, reset the logsRequested flag so we can request them again
    setLogsRequested(false)

    // Request logs if connected
    if (isConnected) {
      console.log('[DEBUG] Connected, requesting logs on page mount')
      requestLogs()
    }

    // No cleanup needed - when navigating away, we want the flag to remain true
    // until we explicitly set it to false when returning to the console
  }, [isConnected, requestLogs, setLogsRequested])

  const { isNodeUnderMaintenance } = server || {}

  return (
    <div className="p-6 bg container mx-auto transition-all">
      <div className="grid grid-cols-10 gap-6">
        {/* Server Status Card */}
        <ServerStatusCard />

        {/* Power Controls and Console */}

        <div className="flex flex-col col-span-10 space-y-2">
          <PowerControls
            status={status}
            isNodeUnderMaintenance={isNodeUnderMaintenance}
          />
          <ConsoleClient />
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
