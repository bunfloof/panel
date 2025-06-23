'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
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

// Type definitions remain the same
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

// Fetcher function with AbortController support
const fetcher = async (url: string) => {
  const controller = new AbortController()

  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) throw new Error('Failed to fetch data')
    return res.json()
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request cancelled')
    }
    throw error
  }
}

export default function Dashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pageParam = searchParams?.get('page')
  const defaultPage = Number(pageParam) || 1

  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(defaultPage)
  const [showAdminServers, setShowAdminServers] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedPreference = localStorage.getItem('showAdminServers')
      return savedPreference === 'true'
    }
    return false
  })
  const [refreshing, setRefreshing] = useState(false)

  // Track initialization state more robustly
  const [initState, setInitState] = useState<
    'pending' | 'initialized' | 'error'
  >('pending')
  const initTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const fetchAttemptRef = useRef(0)

  // Store server resources separately
  const [serversWithResources, setServersWithResources] = useState<
    Record<string, ServerResources>
  >({})

  // Get user data and admin status from userStore
  const {
    data: user,
    isAdmin,
    fetchUserData,
    error: userError,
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
    if (initState === 'initialized') {
      const queryString = getQueryString()
      const url = queryString ? `/?${queryString}` : '/'
      router.push(url, { scroll: false })
    }
  }, [
    initState,
    currentPage,
    searchQuery,
    showAdminServers,
    router,
    getQueryString,
  ])

  // More resilient initialization
  useEffect(() => {
    const initializeUser = async () => {
      // Clear any existing timeout
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current)
      }

      // Set a timeout to force initialization after 3 seconds
      initTimeoutRef.current = setTimeout(() => {
        if (initState === 'pending') {
          console.warn('Initialization timeout - proceeding without user data')
          setInitState('initialized')
        }
      }, 3000)

      try {
        // Only fetch if we don't have user data and haven't exceeded retry limit
        if (!user && fetchAttemptRef.current < 3) {
          fetchAttemptRef.current++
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

        // Initialize successfully if we have user data or determined there's an error
        if (user || userError || fetchAttemptRef.current >= 3) {
          setInitState('initialized')
          clearTimeout(initTimeoutRef.current)
        }
      } catch (error) {
        console.error('Error initializing user:', error)
        // Still initialize even if there's an error
        setInitState('initialized')
        clearTimeout(initTimeoutRef.current)
      }
    }

    initializeUser()

    // Cleanup
    return () => {
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current)
      }
    }
  }, [user, isAdmin, userError, fetchUserData, initState])

  // Build API URL based on current filters
  const getApiUrl = () => {
    const filterParam = searchQuery ? `&filter[*]=${searchQuery}` : ''
    const adminParam = showAdminServers && isAdmin ? '&type=admin' : ''
    return `/api/client?page=${currentPage}${filterParam}${adminParam}`
  }

  // Fetch servers data with SWR
  const {
    data: serversData,
    error: serversError,
    isLoading,
    isValidating,
    mutate,
  } = useSWR(
    // Always try to fetch, don't wait for full initialization
    initState !== 'error' ? getApiUrl() : null,
    fetcher,
    {
      revalidateOnFocus: false,
      refreshInterval: 0,
      // Add error retry with backoff
      errorRetryCount: 3,
      errorRetryInterval: 1000,
      // Keep previous data while revalidating
      keepPreviousData: true,
    }
  )

  // Function to fetch resources for servers
  const fetchServerResources = useCallback(async (serverData: Server[]) => {
    const abortControllers: AbortController[] = []

    try {
      await Promise.all(
        serverData.map(async (server: Server) => {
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
          } catch (error: unknown) {
            if (!(error instanceof Error) || error.name !== 'AbortError') {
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

  // Auto-refresh with cleanup
  useEffect(() => {
    if (!serversData?.data || serversData.data.length === 0) return

    const intervalId = setInterval(() => {
      if (!refreshing) {
        fetchServerResources(serversData.data)
      }
    }, 30000)

    return () => clearInterval(intervalId)
  }, [serversData, refreshing, fetchServerResources])

  // Refresh handler
  const refreshServerResources = async () => {
    if (refreshing) return

    setRefreshing(true)
    try {
      setServersWithResources({})
      await mutate()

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

  const handleToggleAdminView = () => {
    const newValue = !showAdminServers
    setShowAdminServers(newValue)
    localStorage.setItem('showAdminServers', newValue.toString())
    setCurrentPage(1)
    setServersWithResources({})
    mutate()
  }

  const renderServerRow = (server: Server, index: number) => {
    const resources = serversWithResources[server.attributes.uuid]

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

  // Determine loading state
  const isInitializing = initState === 'pending'
  const hasError = serversError && !serversData
  const showLoading = isInitializing || (isLoading && !serversData)
  const showContent = !showLoading && (serversData || hasError)

  // Get total pages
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
              disabled={refreshing || !serversData}
              className="ml-4 flex items-center gap-1"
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
      ) : hasError ? (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground mb-4">
            Failed to load servers. Please try again.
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

      {totalPages > 1 && showContent && (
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
