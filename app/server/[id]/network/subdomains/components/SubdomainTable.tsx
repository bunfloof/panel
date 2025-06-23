'use client'

import { useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import useSWR, { mutate } from 'swr'
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { PlusIcon, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import getSubdomains from '@/api/v1/subdomains/getSubdomains'
import updateSubdomain from '@/api/v1/subdomains/updateSubdomain'
import deleteSubdomain from '@/api/v1/subdomains/deleteSubdomain'
import { SubdomainRow } from './SubdomainRow'
import { CreateSubdomainDialog } from './CreateSubdomainDialog'
import { useSubdomainStore } from '@/stores/subdomainStore'

interface SubdomainObject {
  id: number
  server_uuid: string
  selectedname: string
  selectedzone: string
  selectedrecordtype: string
  selectedproxystatus: string
  selectedttl: string
  selectedip: string
  selectedcontent: string
  selectedport: number
  created_at: string
  updated_at: string
}

// SWR fetcher function
const subdomainsFetcher = async (key: string) => {
  const [token, serverUuid] = key.split('::')
  const response = await getSubdomains(token, serverUuid)
  if (response.success) {
    return response.subdomains
  }
  throw new Error('Failed to fetch subdomains')
}

export function SubdomainTable() {
  const { server } = useServerStore()
  const { updateSubdomainIfPrimary, removeSubdomainIfPrimary } =
    useSubdomainStore()
  const { data: user } = useUserStore()
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  const token = user?.token
  const cacheKey = token && server?.uuid ? `${token}::${server.uuid}` : null

  // Use SWR for data fetching
  const {
    data: subdomains = [],
    error,
    isLoading,
  } = useSWR(cacheKey, subdomainsFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    revalidateIfStale: true,
    dedupingInterval: 5000,
    focusThrottleInterval: 10000,
    refreshInterval: 0,
    onError: (err) => {
      console.error('Failed to load subdomains:', err)
      toast.error('Failed to fetch subdomains')
    },
  })

  const handleUpdateSubdomain = async (
    subdomain: SubdomainObject,
    data: { name: string; zone: string; ip: string; port: number }
  ) => {
    if (!token || !cacheKey) return

    try {
      const response = await updateSubdomain(token, {
        server_uuid: subdomain.server_uuid,
        old_record_type: subdomain.selectedrecordtype as 'A' | 'SRV' | 'CNAME',
        old_name: subdomain.selectedname,
        old_zone: subdomain.selectedzone,
        name: data.name,
        zone: data.zone,
        ip: data.ip,
        port: data.port,
        record_type: subdomain.selectedrecordtype as 'A' | 'SRV' | 'CNAME',
      })

      if (response.success) {
        toast.success(response.message)

        // Update cache after successful API response
        const updatedSubdomains = subdomains.map((item: SubdomainObject) =>
          item.id === subdomain.id
            ? {
                ...item,
                selectedname: data.name,
                selectedzone: data.zone,
                selectedip: data.ip,
                selectedport: data.port,
                updated_at: new Date().toISOString(),
              }
            : item
        )
        mutate(cacheKey, updatedSubdomains, false)

        // Update server store if this is a primary allocation subdomain
        updateSubdomainIfPrimary(
          {
            ip: data.ip,
            port: data.port,
            domain: `${data.name}.${data.zone}`,
            recordType: subdomain.selectedrecordtype,
          },
          server?.allocations || []
        )

        // Revalidate to get the actual updated data from server
        mutate(cacheKey)
      } else {
        toast.error('Failed to update subdomain')
      }
    } catch (error: unknown) {
      console.error('Error updating subdomain:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: string } } })?.response
              ?.data?.error || 'Failed to update subdomain'
          : 'Failed to update subdomain'
      toast.error(errorMessage)
    }
  }

  const handleDeleteSubdomain = async (subdomain: SubdomainObject) => {
    if (!token || !cacheKey) return

    try {
      const response = await deleteSubdomain(token, {
        server_uuid: subdomain.server_uuid,
        name: subdomain.selectedname,
        zone: subdomain.selectedzone,
        record_type: subdomain.selectedrecordtype,
      })

      if (response.success) {
        toast.success(response.message)

        // Update cache after successful API response
        const updatedSubdomains = subdomains.filter(
          (item: SubdomainObject) => item.id !== subdomain.id
        )
        mutate(cacheKey, updatedSubdomains, false)

        // Remove from server store if this was a primary allocation subdomain
        // Pass the remaining subdomains (after deletion) to find potential replacements
        removeSubdomainIfPrimary(
          {
            ip: subdomain.selectedip,
            port: subdomain.selectedport,
          },
          server?.allocations || [],
          updatedSubdomains
        )
      } else {
        toast.error('Failed to delete subdomain')
      }
    } catch (error: unknown) {
      console.error('Error deleting subdomain:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: string } } })?.response
              ?.data?.error || 'Failed to delete subdomain'
          : 'Failed to delete subdomain'
      toast.error(errorMessage)
    }
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-center">
          <p className="text-red-600 mb-4">Failed to load subdomains</p>
          <Button onClick={() => mutate(cacheKey)} variant="outline">
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (subdomains.length === 0) {
    return (
      <>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Subdomains</h2>
            <p className="text-muted-foreground">
              Manage subdomains for your server
            </p>
          </div>
          <Button onClick={() => setShowCreateDialog(true)}>
            <PlusIcon className="h-4 w-4 mr-2" />
            Create Subdomain
          </Button>
        </div>

        <div className="bg-card border rounded-lg p-8 text-center">
          <h3 className="text-lg font-semibold mb-2">
            No subdomains configured
          </h3>
          <p className="text-muted-foreground mb-4">
            You haven’t set up any subdomains for this server yet. Subdomains
            allow you to access your server through custom domain names.
          </p>
          <Button onClick={() => setShowCreateDialog(true)}>
            <PlusIcon className="h-4 w-4 mr-2" />
            Create your first subdomain
          </Button>
        </div>

        <CreateSubdomainDialog
          open={showCreateDialog}
          onOpenChange={setShowCreateDialog}
        />
      </>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">Subdomains</h2>
          <p className="text-muted-foreground">
            Manage subdomains for your server
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <PlusIcon className="h-4 w-4 mr-2" />
          Create Subdomain
        </Button>
      </div>

      {/* Desktop Table */}
      <div className="hidden xl:block bg-card">
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Type</TableHead>
                  <TableHead className="min-w-0">Name</TableHead>
                  <TableHead className="min-w-0">Zone</TableHead>
                  <TableHead className="min-w-0">Content</TableHead>
                  <TableHead className="w-24">Allocation</TableHead>
                  <TableHead className="w-20">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subdomains.map((subdomain: SubdomainObject) => (
                  <SubdomainRow
                    key={subdomain.id}
                    subdomain={subdomain}
                    onUpdate={handleUpdateSubdomain}
                    onDelete={handleDeleteSubdomain}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="xl:hidden space-y-4 bg-card">
        {subdomains.map((subdomain: SubdomainObject) => (
          <SubdomainRow
            key={subdomain.id}
            subdomain={subdomain}
            onUpdate={handleUpdateSubdomain}
            onDelete={handleDeleteSubdomain}
            isMobile
          />
        ))}
      </div>

      <CreateSubdomainDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />
    </>
  )
}
