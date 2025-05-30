'use client'

import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { RefreshCw, ArrowLeft, Edit } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import ServerRow from './components/ServerRow'
import { useUserStore } from '@/stores/userStore'
import getAccessibleServers from '@/api/v1/client/getAccessibleServers'
import useSWR from 'swr'

interface ServerData {
  object: 'server'
  attributes: {
    server_owner: boolean
    identifier: string
    internal_id: number
    external_id: string | null
    uuid: string
    name: string
    description: string
    limits: {
      memory: number
      swap: number
      disk: number
      io: number
      cpu: number
      threads: number | null
      oom_disabled: boolean
    }
    status: string | null
    is_suspended: boolean
    is_installing: boolean
    is_transferring: boolean
    default_allocation: {
      ip: string
      ip_alias: string | null
      port: number
    }
  }
}

type ServerResources = {
  current_state: 'offline' | 'running' | 'starting' | null
  is_suspended: boolean
  resources: {
    memory_bytes: number
    cpu_absolute: number
    disk_bytes: number
    network_rx_bytes: number
    network_tx_bytes: number
    uptime: number
  }
}

// Fetcher function for SWR
const projectServersFetcher = async (
  url: string,
  token: string,
  projectId: string
) => {
  const response = await getAccessibleServers(token, projectId)
  return response
}

export default function ProjectPage() {
  const params = useParams()
  const projectId = params.id as string

  const [refreshing, setRefreshing] = useState(false)
  const [editMode, setEditMode] = useState(false)

  // Store server resources separately
  const [serversWithResources, setServersWithResources] = useState<
    Record<string, ServerResources>
  >({})

  const { data: user } = useUserStore()

  // Use SWR to fetch project servers
  const {
    data: serversData,
    error: serversError,
    isLoading,
    isValidating,
    mutate,
  } = useSWR(
    user?.token
      ? [`project-servers-${projectId}`, user.token, projectId]
      : null,
    ([url, token, projectId]) => projectServersFetcher(url, token, projectId),
    {
      revalidateOnFocus: false,
      refreshInterval: 0,
      errorRetryCount: 3,
      errorRetryInterval: 1000,
      keepPreviousData: true,
    }
  )

  // Function to fetch resources for servers
  const fetchServerResources = useCallback(async (serverData: ServerData[]) => {
    const abortControllers: AbortController[] = []

    try {
      await Promise.all(
        serverData.map(async (server: ServerData) => {
          const uuid = server.attributes.uuid
          const controller = new AbortController()
          abortControllers.push(controller)

          if (
            server.attributes.is_installing ||
            server.attributes.is_suspended
          ) {
            return
          }

          try {
            const resourcesResponse = await fetch(
              `/api/client/servers/${uuid}/resources`,
              { signal: controller.signal }
            )
            if (!resourcesResponse.ok) return

            const resourcesData = await resourcesResponse.json()

            setServersWithResources((current) => ({
              ...current,
              [uuid]: resourcesData.attributes,
            }))
          } catch (error: any) {
            if (error.name !== 'AbortError') {
              console.error(
                `Error fetching resources for server ${server.attributes.name}:`,
                error
              )
            }
          }
        })
      )
    } catch (error) {
      console.error('Error in fetchServerResources:', error)
    }

    // Return cleanup function
    return () => {
      abortControllers.forEach((controller) => controller.abort())
    }
  }, [])

  // Fetch resources with cleanup
  useEffect(() => {
    if (!serversData?.data || serversData.data.length === 0) return

    const cleanup = fetchServerResources(serversData.data)
    return () => {
      cleanup.then((cleanupFn) => cleanupFn && cleanupFn())
    }
  }, [serversData, fetchServerResources])

  // Auto-refresh resources
  useEffect(() => {
    if (!serversData?.data || serversData.data.length === 0) return

    const intervalId = setInterval(() => {
      if (!refreshing) {
        fetchServerResources(serversData.data)
      }
    }, 30000)

    return () => clearInterval(intervalId)
  }, [serversData, refreshing, fetchServerResources])

  // Refresh handler using SWR mutate
  const refreshServers = async () => {
    if (refreshing) return

    setRefreshing(true)
    try {
      setServersWithResources({})
      await mutate()

      if (serversData?.data && serversData.data.length > 0) {
        await fetchServerResources(serversData.data)
      }
    } catch (error) {
      console.error('Error refreshing servers:', error)
    } finally {
      setRefreshing(false)
    }
  }

  // Handle server deletion by refreshing the list
  const handleServerDeleted = useCallback(
    async (serverId: number) => {
      await refreshServers()
    },
    [refreshServers]
  )

  const renderServerRow = (server: ServerData, index: number) => {
    const resources = serversWithResources[server.attributes.uuid]

    const serverData = {
      id: server.attributes.identifier,
      internalId: server.attributes.internal_id,
      externalId: server.attributes.external_id || '',
      uuid: server.attributes.uuid,
      name: server.attributes.name,
      description: server.attributes.description,

      allocations: [
        {
          ip: server.attributes.default_allocation.ip,
          port: server.attributes.default_allocation.port,
          alias: server.attributes.default_allocation.ip_alias || undefined, // Convert null to undefined
          isDefault: true,
        },
      ],
      limits: {
        memory: server.attributes.limits.memory,
        disk: server.attributes.limits.disk,
        cpu: server.attributes.limits.cpu,
      },
      status: server.attributes.is_installing
        ? 'installing'
        : server.attributes.is_suspended
        ? 'suspended'
        : server.attributes.status || undefined, // Convert null to undefined
      isTransferring: server.attributes.is_transferring,
      isInstalling: server.attributes.is_installing,
      isSuspended: server.attributes.is_suspended,
      resources: resources
        ? {
            status: resources.current_state,
            isSuspended: resources.is_suspended,
            cpuUsagePercent: resources.resources.cpu_absolute,
            memoryUsageInBytes: resources.resources.memory_bytes,
            diskUsageInBytes: resources.resources.disk_bytes,
          }
        : undefined,
    }

    return (
      <ServerRow
        key={server.attributes.uuid}
        server={serverData}
        projectId={projectId}
        editMode={editMode}
        className={index > 0 ? 'mt-2' : ''}
        onServerDeleted={handleServerDeleted}
      />
    )
  }

  // Determine loading state
  const hasError = serversError && !serversData
  const showLoading = isLoading && !serversData
  const showContent = !showLoading && (serversData || hasError)

  if (showLoading) {
    return (
      <div className="container mx-auto p-4">
        <div className="mb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/projects"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <h1 className="text-2xl font-bold">Project {projectId}</h1>
          </div>
        </div>
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      </div>
    )
  }

  if (hasError) {
    return (
      <div className="container mx-auto p-4">
        <div className="mb-6">
          <div className="flex items-center gap-4">
            <Link
              href="/projects"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <h1 className="text-2xl font-bold">Project {projectId}</h1>
          </div>
        </div>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground mb-4">
            Failed to load project servers. Please try again.
          </p>
          <Button
            variant="outline"
            onClick={() => mutate()}
            className="flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const servers = serversData?.data || []

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/projects"
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Project {projectId}</h1>
              <p className="text-muted-foreground mt-1">
                {servers.length} server{servers.length !== 1 ? 's' : ''} in this
                project
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditMode(!editMode)}
              disabled={servers.length === 0}
              className={`flex items-center gap-1 ${
                editMode
                  ? 'bg-primary text-primary-foreground hover:bg-primary-foreground/90'
                  : ''
              }`}
            >
              <Edit className="h-4 w-4" />
              <span className="hidden sm:inline">
                {editMode ? 'Cancel Edit' : 'Edit Servers'}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshServers}
              disabled={refreshing || !serversData}
              className="flex items-center gap-1"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  refreshing || isValidating ? 'animate-spin' : ''
                }`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      {servers.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">
            No servers found in this project.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {servers.map((server: ServerData, index: number) =>
              renderServerRow(server, index)
            )}
          </div>
        </>
      )}

      {/* Create Server Button */}
      <div className="flex justify-end mt-6">
        <Button asChild>
          <Link href={`/projects/${projectId}/createserver`}>
            Create Server
          </Link>
        </Button>
      </div>
    </div>
  )
}
