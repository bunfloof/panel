'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/ui/spinner'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import ServerRow from './ServerRow'
import { useUserStore } from '@/stores/userStore'
import useSWR from 'swr'

// Type definitions
type ServerAllocation = {
  id: number
  ip: string
  port: number
  alias?: string
  is_default: boolean
}

type ServerLimits = {
  memory: number
  disk: number
  cpu: number
}

type ServerAttributes = {
  identifier: string
  uuid: string
  name: string
  description?: string
  node: string
  is_suspended: boolean
  is_installing: boolean
  limits: ServerLimits
  relationships: {
    allocations: {
      data: {
        attributes: ServerAllocation
      }[]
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

type Server = {
  attributes: ServerAttributes
  resources?: ServerResources
}

// Fetcher function for SWR
const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Failed to fetch data')
  return res.json()
}

export default function Dashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pageParam = searchParams.get('page')
  const defaultPage = Number(pageParam) || 1

  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(defaultPage)
  const [initialized, setInitialized] = useState(false)
  const [showAdminServers, setShowAdminServers] = useState(() => {
    // Initialize from localStorage if available
    if (typeof window !== 'undefined') {
      const savedPreference = localStorage.getItem('showAdminServers')
      return savedPreference === 'true'
    }
    return false
  })
  const [refreshing, setRefreshing] = useState(false)
  const [initialLoad, setInitialLoad] = useState(true)

  // Store server resources separately - keyed by server UUID
  const [serversWithResources, setServersWithResources] = useState<
    Record<string, ServerResources>
  >({})

  // Get user data and admin status from userStore
  const {
    data: user,
    isAdmin,
    fetchUserData,
    loading: userLoading,
  } = useUserStore()

  // Create query string for filtering
  const getQueryString = useCallback(() => {
    const params = new URLSearchParams()
    if (currentPage > 1) params.set('page', currentPage.toString())
    if (searchQuery) params.set('filter', searchQuery)
    if (showAdminServers && isAdmin) params.set('type', 'admin')
    return params.toString()
  }, [currentPage, searchQuery, showAdminServers, isAdmin])

  // Update URL when parameters change
  useEffect(() => {
    if (initialized) {
      const queryString = getQueryString()
      const url = queryString ? `/?${queryString}` : '/'
      router.push(url, { scroll: false })
    }
  }, [
    initialized,
    currentPage,
    searchQuery,
    showAdminServers,
    router,
    getQueryString,
  ])

  // Initialize user data and admin status
  useEffect(() => {
    const initializeUser = async () => {
      if (!user && !userLoading) {
        await fetchUserData()
      }

      // Reset admin view if user is not admin
      if (
        user &&
        !isAdmin &&
        localStorage.getItem('showAdminServers') === 'true'
      ) {
        localStorage.setItem('showAdminServers', 'false')
        setShowAdminServers(false)
      }

      // Mark as initialized once we have user data or determined there's an error
      if (user || (!userLoading && !user)) {
        setInitialized(true)
      }
    }

    initializeUser()
  }, [user, isAdmin, userLoading, fetchUserData])

  // Build API URL based on current filters
  const getApiUrl = () => {
    const filterParam = searchQuery ? `&filter[*]=${searchQuery}` : ''
    const adminParam = showAdminServers && isAdmin ? '&type=admin' : ''
    return `/api/client?page=${currentPage}${filterParam}${adminParam}`
  }

  // Fetch servers data with SWR - this gives us the basic server info without resources
  const {
    data: serversData,
    isLoading,
    mutate,
  } = useSWR(initialized ? getApiUrl() : null, fetcher, {
    revalidateOnFocus: false,
    refreshInterval: 0,
    onSuccess: () => {
      // Mark initial load as complete when we get first successful data
      setInitialLoad(false)
    },
  })

  // Function to fetch resources for servers
  const fetchServerResources = useCallback(
    async (serverData: Server[]) => {
      // Process each server in parallel
      await Promise.all(
        serverData.map(async (server: Server) => {
          const uuid = server.attributes.uuid

          // Skip if server is suspended/installing - we'll check for existing resources in the state update
          if (
            server.attributes.is_installing ||
            server.attributes.is_suspended
          ) {
            return
          }

          try {
            const resourcesResponse = await fetch(
              `/api/client/servers/${uuid}/resources`
            )
            if (!resourcesResponse.ok) return

            const resourcesData = await resourcesResponse.json()

            // Update this specific server's resources using functional update
            setServersWithResources((current) => ({
              ...current,
              [uuid]: resourcesData.attributes,
            }))
          } catch (error) {
            console.error(
              `Error fetching resources for server ${server.attributes.name}:`,
              error
            )
          }
        })
      )
    },
    [] // No dependencies needed - function is stable
  )

  // Fetch resources for each server individually
  useEffect(() => {
    if (!serversData?.data || serversData.data.length === 0) return

    // Call the memoized function with the current servers
    fetchServerResources(serversData.data)
  }, [serversData, fetchServerResources])

  // Auto-refresh resources at intervals
  useEffect(() => {
    if (!initialized || !serversData?.data || serversData.data.length === 0)
      return

    const intervalId = setInterval(() => {
      // Only refresh resources for existing servers without re-fetching the entire list
      if (!refreshing) {
        // Use the same function to refresh resources
        fetchServerResources(serversData.data)
      }
    }, 30000)

    return () => clearInterval(intervalId)
  }, [initialized, serversData, refreshing, fetchServerResources])

  // Refresh server resources manually
  const refreshServerResources = async () => {
    if (refreshing) return

    setRefreshing(true)
    try {
      // First clear the existing resources so we show loading state
      setServersWithResources({})

      // Refresh the base server data first
      await mutate()

      // Then refresh resources for each server
      if (serversData?.data && serversData.data.length > 0) {
        await fetchServerResources(serversData.data)
      }
    } catch (error) {
      console.error('Error refreshing resources:', error)
    } finally {
      setRefreshing(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  // Handle admin view toggle - this needs to refetch data
  const handleToggleAdminView = () => {
    const newValue = !showAdminServers
    setShowAdminServers(newValue)
    localStorage.setItem('showAdminServers', newValue.toString())

    // Reset to page 1 when toggling views
    setCurrentPage(1)

    // Clear resources cache
    setServersWithResources({})

    // Re-fetch servers with new admin filter
    mutate()
  }

  const renderServerRow = (server: Server, index: number) => {
    // Get this server's resources if available
    const resources = serversWithResources[server.attributes.uuid]

    // Convert server to the format expected by ServerRow
    const serverData = {
      id: server.attributes.identifier,
      uuid: server.attributes.uuid,
      name: server.attributes.name,
      description: server.attributes.description,
      allocations: server.attributes.relationships.allocations.data.map(
        (a) => ({
          ip: a.attributes.ip,
          port: a.attributes.port,
          alias: a.attributes.alias,
          isDefault: a.attributes.is_default,
        })
      ),
      limits: server.attributes.limits,
      status: server.attributes.is_installing
        ? 'installing'
        : server.attributes.is_suspended
        ? 'suspended'
        : undefined,
      isTransferring: false,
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
        className={index > 0 ? 'mt-2' : ''}
      />
    )
  }

  // Show loading only on initial page load
  const showLoading = initialLoad || isLoading || userLoading

  // Get total pages from server data
  const totalPages = serversData?.meta?.pagination?.total_pages || 1

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <div className="flex items-center gap-2">
                <p className="text-xs uppercase text-neutral-400">
                  {showAdminServers
                    ? "Showing others' servers"
                    : 'Showing your servers'}
                </p>
                <Switch
                  checked={showAdminServers}
                  onCheckedChange={handleToggleAdminView}
                />
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={refreshServerResources}
              disabled={refreshing}
              className="ml-4 flex items-center gap-1"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search servers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
      </div>

      {showLoading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : (
        <div className="space-y-2">
          {!serversData?.data || serversData.data.length === 0 ? (
            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                {showAdminServers
                  ? 'There are no other servers to display.'
                  : 'There are no servers associated with your account.'}
              </p>
            </div>
          ) : (
            serversData.data.map((server: Server, index: number) =>
              renderServerRow(server, index)
            )
          )}
        </div>
      )}

      {totalPages > 1 && !showLoading && (
        <Pagination className="mt-6">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                className={
                  currentPage === 1 ? 'pointer-events-none opacity-50' : ''
                }
              />
            </PaginationItem>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <PaginationItem key={page}>
                <PaginationLink
                  onClick={() => handlePageChange(page)}
                  isActive={currentPage === page}
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            ))}

            <PaginationItem>
              <PaginationNext
                onClick={() =>
                  handlePageChange(Math.min(totalPages, currentPage + 1))
                }
                className={
                  currentPage === totalPages
                    ? 'pointer-events-none opacity-50'
                    : ''
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  )
}
