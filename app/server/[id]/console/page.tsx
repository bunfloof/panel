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
  const { consoleLines, requestLogs } = useConsoleStore()
  const { isConnected, server, status } = useServerStore()

  // Request logs when console page is mounted if needed
  useEffect(() => {
    // console.log(
    //   '[DEBUG] Console page mounted, connection status:',
    //   isConnected,
    //   'console lines:',
    //   consoleLines.length
    // )

    // If WebSocket is already connected and we have no console logs,
    // request logs. This handles the case where:
    // - User reloads on a different page (e.g., /files)
    // - WebSocket connects and requests logs, but console page isn't mounted yet to receive them
    // - User navigates to /console, console is empty, so we request logs again
    // Note: requestLogs() has built-in duplicate prevention (2 second cooldown)
    if (isConnected && consoleLines.length === 0) {
      console.log(
        '[DEBUG] Already connected with no console logs, requesting logs for console page mount'
      )
      // Small delay to ensure event handlers are registered
      setTimeout(() => {
        requestLogs()
      }, 100)
    }
  }, [isConnected, consoleLines.length, requestLogs])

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
