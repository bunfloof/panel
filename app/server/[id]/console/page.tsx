'use client'

import { useEffect } from 'react'
import ConsoleClient from './components/ConsoleClient'
import ServerStats from './components/ServerStats'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore } from '@/stores/serverStore'

export default function ConsolePage() {
  const { requestLogs, logsRequested, setLogsRequested } = useConsoleStore()
  const { isConnected } = useServerStore()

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

  return (
    <>
      <ConsoleClient />
      <ServerStats />
    </>
  )
}
