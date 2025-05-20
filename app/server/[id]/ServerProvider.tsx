'use client'

import {
  useState,
  useEffect,
  ReactNode,
  createContext,
  useContext,
} from 'react'
import { WebSocketProvider } from '@/app/WebSocketContext'
import { getServerInfo } from '@/api/server/getServer'
import { ServerInfo } from '@/api/server/types'
import { httpErrorToHuman } from '@/api/http'

// Create a context for server info
export const ServerContext = createContext<{
  server: ServerInfo | null
  loading: boolean
  error: string | null
}>({
  server: null,
  loading: true,
  error: null,
})

// Hook to use server context
export const useServer = () => {
  return useContext(ServerContext)
}

interface ServerProviderProps {
  children: ReactNode
  serverId: string
}

export function ServerProvider({ children, serverId }: ServerProviderProps) {
  const [server, setServer] = useState<ServerInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    setLoading(true)

    const fetchServerInfo = async () => {
      try {
        const serverInfo = await getServerInfo(serverId)

        if (!isMounted) return

        if (serverInfo) {
          setServer(serverInfo)
          setError(null)
        } else {
          setError('Failed to load server information')
        }
      } catch (err: any) {
        if (!isMounted) return
        console.error(err)
        setError(httpErrorToHuman(err) || 'Failed to load server information')
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    fetchServerInfo()

    return () => {
      isMounted = false
    }
  }, [serverId])

  const serverContextValue = {
    server,
    loading,
    error,
  }

  return (
    <ServerContext.Provider value={serverContextValue}>
      <WebSocketProvider serverInfo={server}>{children}</WebSocketProvider>
    </ServerContext.Provider>
  )
}
