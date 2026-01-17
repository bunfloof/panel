'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Allocation } from '@/api/server/getServer'
import { AllocationRow } from './components/AllocationRow'
import { Button } from '@/components/ui/button'
import { PlusIcon } from 'lucide-react'
import {
  createServerAllocation,
  getServerAllocations,
} from '@/api/server/network'
import createAllocation from '@/api/v1/allocations/createAllocation'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import { CreateCustomAllocationDialog } from './components/CreateCustomAllocationDialog'

export default function NetworkPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isCustomDialogOpen, setIsCustomDialogOpen] = useState(false)

  // Check if server has a dedicated IP (port 19132 or 25565)
  const dedicatedIpInfo = useMemo(() => {
    const dedicatedAllocation = allocations.find(
      (allocation) => allocation.port === 19132 || allocation.port === 25565
    )
    return dedicatedAllocation
      ? { hasDedicatedIp: true, ip: dedicatedAllocation.ip }
      : { hasDedicatedIp: false, ip: '' }
  }, [allocations])

  // Load allocations from API
  const fetchAllocations = useCallback(async () => {
    if (!server) return

    try {
      setIsLoading(true)
      const data = await getServerAllocations(server.uuid)
      setAllocations(data)
    } catch (error) {
      console.error(error)
      toast.error('Failed to load allocations')
      setError('Failed to load allocations. Please try again later.')
    } finally {
      setIsLoading(false)
    }
  }, [server])

  useEffect(() => {
    if (server) {
      fetchAllocations()
    }
  }, [server, fetchAllocations])

  // Handle allocation creation
  const handleCreateAllocation = async () => {
    if (!server) return

    // If server has dedicated IP, open custom dialog instead
    if (dedicatedIpInfo.hasDedicatedIp) {
      setIsCustomDialogOpen(true)
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const newAllocation = await createServerAllocation(server.uuid)

      // Update local state
      setAllocations((prev) => [...prev, newAllocation])

      toast.success('Allocation created successfully')
    } catch (error) {
      console.error('Failed to create allocation:', error)
      setError('Unable to create a new allocation. Please try again later.')
      toast.error('Failed to create allocation')
    } finally {
      setIsCreating(false)
    }
  }

  // Handle custom allocation creation
  const handleCreateCustomAllocation = async (port: number) => {
    if (!server || !dedicatedIpInfo.hasDedicatedIp) return

    // Check if user token is available
    if (!user?.token) {
      const errorMessage =
        'Authentication token not available. Please refresh the page.'
      toast.error(errorMessage)
      throw new Error(errorMessage)
    }

    try {
      await createAllocation({
        token: user.token,
        serverUuid: server.uuid,
        ip: dedicatedIpInfo.ip,
        port,
      })

      // Refetch allocations to get the real ID from the server
      // (the custom allocation API doesn't return the allocation ID)
      await fetchAllocations()

      toast.success('Custom allocation created successfully')
    } catch (error) {
      console.error('Failed to create custom allocation:', error)

      // Extract error message from API response
      let errorMessage = 'Failed to create custom allocation'
      if (error instanceof Error) {
        errorMessage = error.message
      }
      if (typeof error === 'object' && error !== null && 'response' in error) {
        const axiosError = error as { response?: { data?: { error?: string } } }
        errorMessage = axiosError.response?.data?.error || errorMessage
      }

      toast.error(errorMessage)
      throw new Error(errorMessage)
    }
  }

  // Handle allocation deletion (update state locally)
  const handleAllocationDeleted = useCallback((deletedId: number) => {
    setAllocations((prevAllocations) =>
      prevAllocations.filter((allocation) => allocation.id !== deletedId)
    )
  }, [])

  // When an allocation is set as primary, update all allocations to reflect new primary
  const handlePrimaryUpdated = useCallback((newPrimaryId: number) => {
    // Update allocations locally instead of refetching to maintain order
    setAllocations((prevAllocations) =>
      prevAllocations.map((allocation) => ({
        ...allocation,
        isDefault: allocation.id === newPrimaryId,
      }))
    )
  }, [])

  if (isLoading && allocations.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" />
      </div>
    )
  }

  const allocationLimit = server?.featureLimits?.allocations || 0

  return (
    <div>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {allocations.length === 0 ? (
        <div className="bg-card border rounded-lg p-8 text-center">
          <p className="text-muted-foreground">
            No allocations have been assigned to this server yet.
          </p>
        </div>
      ) : (
        <div>
          {allocations.map((allocation) => (
            <AllocationRow
              key={`${allocation.ip}:${allocation.port}`}
              allocation={allocation}
              onUpdated={handlePrimaryUpdated}
              onAllocationDeleted={handleAllocationDeleted}
            />
          ))}
        </div>
      )}

      {allocationLimit > 0 && (
        <div className="mt-6 sm:flex items-center justify-end">
          <p className="text-sm text-muted-foreground mb-4 sm:mr-6 sm:mb-0">
            You are currently using {allocations.length} of {allocationLimit}{' '}
            allowed allocations for this server.
          </p>
          {allocationLimit > allocations.length && (
            <Button
              onClick={handleCreateAllocation}
              disabled={isCreating}
              className="w-full sm:w-auto"
            >
              {isCreating ? (
                <Spinner size="sm" className="mr-2" />
              ) : (
                <PlusIcon className="h-4 w-4 mr-2" />
              )}
              Create Allocation
            </Button>
          )}
        </div>
      )}

      {/* Custom Allocation Dialog */}
      <CreateCustomAllocationDialog
        open={isCustomDialogOpen}
        onOpenChange={setIsCustomDialogOpen}
        dedicatedIp={dedicatedIpInfo.ip}
        onSubmit={handleCreateCustomAllocation}
      />
    </div>
  )
}
