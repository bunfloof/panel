'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Server,
  HardDrive,
  Cpu,
  MemoryStick,
  Activity,
  Search,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'

// Type definitions
type ServerAllocation = {
  id: number
  ip: string
  port: number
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

type UserAttributes = {
  id: number
  admin: boolean
  username: string
  email: string
  first_name: string
  last_name: string
  language: string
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

type ApiResponse = {
  data: Server[]
  meta: {
    pagination: {
      total: number
      count: number
      per_page: number
      current_page: number
      total_pages: number
    }
  }
}

export default function ServersPage() {
  const [servers, setServers] = useState<Server[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [refreshing, setRefreshing] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [initialized, setInitialized] = useState(false)
  const [showAdminServers, setShowAdminServers] = useState(() => {
    // Initialize from localStorage if available
    if (typeof window !== 'undefined') {
      const savedPreference = localStorage.getItem('showAdminServers')
      return savedPreference === 'true'
    }
    return false
  })

  // Check if user is admin
  const checkAdminStatus = async () => {
    try {
      const response = await fetch('/api/client/account')
      const data = await response.json()
      const isUserAdmin = data.attributes.admin
      setIsAdmin(isUserAdmin)

      // If localStorage has admin view enabled but user is not admin, reset it
      if (!isUserAdmin && localStorage.getItem('showAdminServers') === 'true') {
        localStorage.setItem('showAdminServers', 'false')
        setShowAdminServers(false)
      }

      return isUserAdmin
    } catch (error) {
      console.error('Error checking admin status:', error)
      setIsAdmin(false)
      return false
    }
  }

  // Fetch servers data - now doesn't rely on checkAdminStatus
  const fetchServers = async (page = 1, filter = '', fullReload = true) => {
    if (fullReload) {
      setLoading(true)
    }
    try {
      const filterParam = filter ? `&filter[*]=${filter}` : ''
      const adminParam = showAdminServers && isAdmin ? '&type=admin' : ''

      console.log(
        `Fetching servers with params: page=${page}, admin=${
          showAdminServers && isAdmin
        }`
      )

      const response = await fetch(
        `/api/client?page=${page}${filterParam}${adminParam}`
      )
      const data: ApiResponse = await response.json()

      setTotalPages(data.meta.pagination.total_pages)

      // Fetch resources for each server
      const serversWithResources = await Promise.all(
        data.data.map(async (server) => {
          if (
            server.attributes.is_installing ||
            server.attributes.is_suspended
          ) {
            return server
          }

          try {
            const resourcesResponse = await fetch(
              `/api/client/servers/${server.attributes.uuid}/resources`
            )
            const resourcesData = await resourcesResponse.json()
            return {
              ...server,
              resources: resourcesData.attributes,
            }
          } catch (error) {
            return server
          }
        })
      )

      setServers(serversWithResources)
    } catch (error) {
      console.error('Error fetching servers:', error)
    } finally {
      if (fullReload) {
        setLoading(false)
      }
    }
  }

  // Initialization effect - only runs once on mount
  useEffect(() => {
    const initialize = async () => {
      try {
        // First, check admin status
        const response = await fetch('/api/client/account')
        const data = await response.json()
        const isUserAdmin = data.attributes.admin
        setIsAdmin(isUserAdmin)

        // Validate saved preferences
        if (
          !isUserAdmin &&
          localStorage.getItem('showAdminServers') === 'true'
        ) {
          localStorage.setItem('showAdminServers', 'false')
          setShowAdminServers(false)
        }

        // Mark as initialized and allow the data fetching effect to run
        setInitialized(true)
      } catch (error) {
        console.error('Error during initialization:', error)
        setIsAdmin(false)
        setInitialized(true)
      }
    }

    initialize()
  }, [])

  // Data fetching effect - runs after initialization and when dependencies change
  useEffect(() => {
    // Only fetch data after initialization is complete
    if (initialized) {
      fetchServers(currentPage, searchQuery)
    }
  }, [initialized, currentPage, searchQuery, showAdminServers])

  // Auto-refresh effect - separate from data fetching
  useEffect(() => {
    // Only set up the interval after initialization
    if (!initialized) return

    const intervalId = setInterval(() => {
      if (!loading) {
        refreshServerResources()
      }
    }, 10000)

    return () => clearInterval(intervalId)
  }, [initialized, loading, showAdminServers])

  const refreshServerResources = async () => {
    setRefreshing(true)

    try {
      // Get the current admin view state
      const isAdminView = showAdminServers && isAdmin

      // For admin view, we need to do a full refresh but without showing loading state
      if (isAdminView) {
        await fetchServers(currentPage, searchQuery, false)
        setRefreshing(false)
        return
      }

      // For regular view, update resources in place without full table refresh
      const updatedServers = await Promise.all(
        servers.map(async (server) => {
          if (
            server.attributes.is_installing ||
            server.attributes.is_suspended ||
            !server.resources
          ) {
            return server
          }

          try {
            const resourcesResponse = await fetch(
              `/api/client/servers/${server.attributes.uuid}/resources`
            )
            const resourcesData = await resourcesResponse.json()

            // Only update the resources part while preserving all other data
            return {
              ...server,
              resources: resourcesData.attributes,
            }
          } catch (error) {
            return server
          }
        })
      )

      // Update servers without triggering unnecessary re-renders
      setServers(updatedServers)
    } catch (error) {
      console.error('Error refreshing resources:', error)
    } finally {
      setRefreshing(false)
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
    fetchServers(1, searchQuery)
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    fetchServers(page, searchQuery)
  }

  const getStatusBadge = (server: Server) => {
    if (server.attributes.is_installing) {
      return <Badge className="bg-blue-500">Installing</Badge>
    }

    if (server.attributes.is_suspended) {
      return <Badge variant="destructive">Suspended</Badge>
    }

    if (!server.resources) {
      return (
        <Badge variant="outline" className="text-gray-500">
          Unknown
        </Badge>
      )
    }

    switch (server.resources.current_state) {
      case 'running':
        return <Badge className="bg-green-500">Online</Badge>
      case 'starting':
        return <Badge className="bg-yellow-500">Starting</Badge>
      case 'offline':
        return (
          <Badge variant="secondary" className="bg-gray-500 text-white">
            Offline
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-gray-500">
            Unknown
          </Badge>
        )
    }
  }

  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return '0 B'

    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']

    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
  }

  const formatUptime = (milliseconds: number) => {
    const seconds = Math.floor(milliseconds / 1000)
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)

    const parts = []

    if (days > 0) parts.push(`${days}d`)
    if (hours > 0) parts.push(`${hours}h`)
    if (minutes > 0) parts.push(`${minutes}m`)

    return parts.join(' ') || 'Just started'
  }

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Server Monitoring</h1>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              variant={showAdminServers ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                const newValue = !showAdminServers
                setShowAdminServers(newValue)
                // Save preference to localStorage
                localStorage.setItem('showAdminServers', newValue.toString())
              }}
              className="flex items-center gap-1"
            >
              {showAdminServers ? 'Hide Admin View' : 'Show Admin View'}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refreshServerResources}
            disabled={refreshing}
            className="flex items-center gap-1"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card mb-8">
        <div className="p-6">
          <form onSubmit={handleSearch} className="flex gap-4">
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
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-4 border rounded-lg">
              <div className="flex justify-between">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-6 w-20" />
              </div>
              <div className="mt-4 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[250px]">Server</TableHead>
                <TableHead>IP:Port</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>CPU</TableHead>
                <TableHead>Memory</TableHead>
                <TableHead>Disk</TableHead>
                <TableHead>Uptime</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {servers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-center py-6 text-muted-foreground"
                  >
                    No servers found
                  </TableCell>
                </TableRow>
              ) : (
                servers.map((server) => {
                  const defaultAllocation =
                    server.attributes.relationships.allocations.data.find(
                      (allocation) => allocation.attributes.is_default
                    )?.attributes

                  // Get resource usage percentages
                  const memoryLimit =
                    server.attributes.limits.memory * 1024 * 1024 // Convert MB to bytes
                  const diskLimit = server.attributes.limits.disk * 1024 * 1024 // Convert MB to bytes
                  const cpuLimit = server.attributes.limits.cpu // CPU limit is stored as percentage * 100

                  const memoryUsage =
                    server.resources?.resources.memory_bytes || 0
                  const diskUsage = server.resources?.resources.disk_bytes || 0
                  const cpuUsage = server.resources?.resources.cpu_absolute || 0
                  // Handle unlimited resources (when limit is 0)
                  const memoryPercentage =
                    memoryLimit === 0
                      ? 0
                      : Math.min(
                          Math.round((memoryUsage / memoryLimit) * 100),
                          100
                        ) || 0
                  const diskPercentage =
                    diskLimit === 0
                      ? 0
                      : Math.min(
                          Math.round((diskUsage / diskLimit) * 100),
                          100
                        ) || 0
                  const cpuPercentage =
                    cpuLimit === 0
                      ? 0
                      : Math.min(
                          Math.round((cpuUsage / (cpuLimit)) * 100),
                          100
                        ) || 0

                  return (
                    <TableRow key={server.attributes.uuid}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/server/${server.attributes.identifier}`}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <Server className="h-4 w-4 text-muted-foreground" />
                          {server.attributes.name}
                        </Link>
                        <div className="text-xs text-muted-foreground mt-1">
                          Node: {server.attributes.node}
                        </div>
                      </TableCell>

                      <TableCell>
                        {defaultAllocation ? (
                          <span>
                            {defaultAllocation.ip}:{defaultAllocation.port}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            No allocation
                          </span>
                        )}
                      </TableCell>

                      <TableCell>{getStatusBadge(server)}</TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Cpu className="h-4 w-4 text-muted-foreground" />
                          <div className="w-full max-w-24">
                            <div className="flex justify-between text-xs mb-1">
                              <span>{cpuUsage.toFixed(1)}%</span>
                              <span>
                                {cpuLimit === 0
                                  ? 'Unlimited'
                                  : `${cpuLimit}%`}
                              </span>
                            </div>
                            <Progress
                              value={cpuPercentage}
                              className={`h-2 ${
                                cpuPercentage > 90
                                  ? 'bg-red-200'
                                  : 'bg-slate-200'
                              }`}
                            />
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <MemoryStick className="h-4 w-4 text-muted-foreground" />
                          <div className="w-full max-w-24">
                            <div className="flex justify-between text-xs mb-1">
                              <span>{formatBytes(memoryUsage)}</span>
                              <span>
                                {server.attributes.limits.memory === 0
                                  ? 'Unlimited'
                                  : formatBytes(memoryLimit)}
                              </span>
                            </div>
                            <Progress
                              value={memoryPercentage}
                              className={`h-2 ${
                                memoryPercentage > 90
                                  ? 'bg-red-200'
                                  : 'bg-slate-200'
                              }`}
                            />
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <HardDrive className="h-4 w-4 text-muted-foreground" />
                          <div className="w-full max-w-24">
                            <div className="flex justify-between text-xs mb-1">
                              <span>{formatBytes(diskUsage)}</span>
                              <span>
                                {server.attributes.limits.disk === 0
                                  ? 'Unlimited'
                                  : formatBytes(diskLimit)}
                              </span>
                            </div>
                            <Progress
                              value={diskPercentage}
                              className={`h-2 ${
                                diskPercentage > 90
                                  ? 'bg-red-200'
                                  : 'bg-slate-200'
                              }`}
                            />
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        {server.resources?.current_state === 'running' ? (
                          <div className="flex items-center gap-2">
                            <Activity className="h-4 w-4 text-muted-foreground" />
                            <span>
                              {formatUptime(server.resources.resources.uptime)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <Pagination className="mt-6">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() =>
                      handlePageChange(Math.max(1, currentPage - 1))
                    }
                    className={
                      currentPage === 1 ? 'pointer-events-none opacity-50' : ''
                    }
                  />
                </PaginationItem>

                {[...Array(totalPages)].map((_, i) => (
                  <PaginationItem key={i}>
                    <PaginationLink
                      onClick={() => handlePageChange(i + 1)}
                      isActive={currentPage === i + 1}
                    >
                      {i + 1}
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
        </>
      )}
    </div>
  )
}
