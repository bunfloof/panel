/* eslint-disable @typescript-eslint/no-explicit-any */
/* typescript needs to FUCK OFF */
'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useUserStore } from '@/stores/userStore'
import getServer from '@/api/v1/application/getServer'
import getNests from '@/api/v1/application/getNests'
import getEggs from '@/api/v1/application/getEggs'
import getEggDetails from '@/api/v1/application/getEggDetails'
import editServer from '@/api/v1/application/editServer'
import getServerResources from '@/api/client/servers/getServerResources'
import getAccessibleServers from '@/api/v1/client/getAccessibleServers'
import getPlan from '@/api/v1/billing/getPlan'
import { NestSelector } from '../../createserver/components/NestSelector'
import { EggSelector } from '../../createserver/components/EggSelector'
import { DockerImageSelector } from '../../createserver/components/DockerImageSelector'
import { EnvironmentVariables } from '../../createserver/components/EnvironmentVariables'

interface ServerLimits {
  product_name: string
  memory: number
  disk: number
}

interface EnvironmentVariable {
  id: number
  env_variable: string
  name: string
  description: string
  default_value: string
  user_editable: boolean
  rules: string
  value?: string
}

interface ServerResources {
  current_state: 'offline' | 'running' | 'starting' | 'stooping' | null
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

export default function EditServerPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params?.id as string
  const serverId = params?.serverId as string
  const { data: user } = useUserStore()
  const abortControllerRef = useRef<AbortController | null>(null)

  // Form state
  const [serverName, setServerName] = useState('')
  const [memory, setMemory] = useState('')
  const [disk, setDisk] = useState('')
  const [selectedNestId, setSelectedNestId] = useState<number | null>(null)
  const [selectedEggId, setSelectedEggId] = useState<number | null>(null)
  const [selectedDockerImage, setSelectedDockerImage] = useState('')
  const [environmentVariables, setEnvironmentVariables] = useState<
    EnvironmentVariable[]
  >([])
  const [reinstall, setReinstall] = useState(false)
  const [keepStartupCommand, setKeepStartupCommand] = useState(false)

  // Original values to track changes
  const [originalValues, setOriginalValues] = useState<any>(null)
  const [currentServer, setCurrentServer] = useState<any>(null)
  const [currentResources, setCurrentResources] =
    useState<ServerResources | null>(null)

  // Loading states
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [loadingEggs, setLoadingEggs] = useState(false)
  const [loadingEggDetails, setLoadingEggDetails] = useState(false)

  // Data
  const [nests, setNests] = useState<any[]>([])
  const [eggs, setEggs] = useState<any[]>([])
  const [selectedEggDetails, setSelectedEggDetails] = useState<any>(null)
  const [originalEggStartup, setOriginalEggStartup] = useState<string | null>(
    null
  )
  const [error, setError] = useState<string | null>(null)

  // Resource allocation data
  const [allocatedResources, setAllocatedResources] = useState<ServerLimits>({
    product_name: '',
    memory: 0,
    disk: 0,
  })
  const [planLimits, setPlanLimits] = useState<ServerLimits>({
    product_name: '',
    memory: 0,
    disk: 0,
  })

  // Calculate available resources (excluding current server)
  const availableMemoryForChanges =
    planLimits.memory -
    (allocatedResources.memory - (originalValues?.memory || 0))
  const availableDiskForChanges =
    planLimits.disk - (allocatedResources.disk - (originalValues?.disk || 0))

  // Fetch initial data and server info
  useEffect(() => {
    if (!user?.token || !serverId) {
      router.push(`/projects/${projectId}`)
      return
    }

    const fetchInitialData = async () => {
      try {
        setLoading(true)
        setError(null)

        // Fetch server details, nests, plan, and all servers in parallel
        const [serverRes, nestsRes, planRes, serversRes] = await Promise.all([
          getServer(user.token!, parseInt(serverId)),
          getNests(user.token!),
          getPlan(user.token!, projectId),
          getAccessibleServers(user.token!, projectId),
        ])

        const server = serverRes.attributes
        setCurrentServer(server)
        setServerName(server.name)
        setMemory(server.limits.memory.toString())
        setDisk(server.limits.disk.toString())
        setSelectedNestId(server.nest)
        setSelectedEggId(server.egg)

        // Store original values
        setOriginalValues({
          name: server.name,
          memory: server.limits.memory,
          disk: server.limits.disk,
          nest: server.nest,
          egg: server.egg,
          dockerImage: server.container.image,
          environment: server.container.environment,
          startupCommand: server.container.startup_command,
        })

        // Calculate total allocated resources across all servers
        const totalMemory = serversRes.data.reduce(
          (sum, serverItem) => sum + serverItem.attributes.limits.memory,
          0
        )
        const totalDisk = serversRes.data.reduce(
          (sum, serverItem) => sum + serverItem.attributes.limits.disk,
          0
        )
        setAllocatedResources({
          product_name: planRes.product_name,
          memory: totalMemory,
          disk: totalDisk,
        })

        // Set plan limits
        setPlanLimits({
          product_name: planRes.product_name,
          memory: parseInt(planRes.memory),
          disk: parseInt(planRes.disk),
        })

        // Set nests
        setNests(nestsRes.data)
      } catch (error) {
        console.error('Failed to fetch initial data:', error)
        setError('Failed to load server data. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchInitialData()
  }, [user?.token, serverId, projectId, router])

  // Fetch current resource usage
  useEffect(() => {
    if (!currentServer) return

    const fetchResources = async () => {
      try {
        const data = await getServerResources(currentServer.uuid)
        setCurrentResources(data.attributes)
      } catch (error) {
        console.error('Failed to fetch resources:', error)
      }
    }

    fetchResources()
    // Refresh every 30 seconds
    const interval = setInterval(fetchResources, 30000)
    return () => clearInterval(interval)
  }, [currentServer])

  // Fetch eggs when nest is selected or when initial data is loaded
  useEffect(() => {
    if (!selectedNestId || !user?.token) return

    const fetchEggs = async () => {
      try {
        setLoadingEggs(true)
        const eggsRes = await getEggs(user.token!, selectedNestId)
        setEggs(eggsRes.data)
      } catch (error) {
        console.error('Failed to fetch eggs:', error)
        toast.error('Failed to load eggs for this nest')
      } finally {
        setLoadingEggs(false)
      }
    }

    fetchEggs()
  }, [selectedNestId, user?.token])

  // Fetch egg details when egg is selected or when initial data is loaded
  useEffect(() => {
    if (!selectedNestId || !selectedEggId || !user?.token) return

    // Verify that the selected egg belongs to the current nest
    const eggBelongsToNest = eggs.some(
      (egg) => egg.attributes.id === selectedEggId
    )

    // If we're loading initial data and eggs aren't loaded yet, wait
    if (eggs.length > 0 && !eggBelongsToNest) {
      setSelectedEggId(null)
      return
    }

    // Cancel any pending request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const fetchEggDetails = async () => {
      try {
        setLoadingEggDetails(true)

        // Create new abort controller for this request
        abortControllerRef.current = new AbortController()

        const eggDetailsRes = await getEggDetails(
          user.token!,
          selectedNestId,
          selectedEggId
        )

        // Check if request was aborted
        if (abortControllerRef.current?.signal.aborted) {
          return
        }

        setSelectedEggDetails(eggDetailsRes.attributes)

        // Store the original egg's default startup command (only once, for the original egg)
        if (
          selectedEggId === originalValues?.egg &&
          originalEggStartup === null
        ) {
          setOriginalEggStartup(eggDetailsRes.attributes.startup || '')
        }

        // Set docker image - use current server's image if it's one of the available options
        const availableImages = Object.values(
          eggDetailsRes.attributes.docker_images
        )
        if (
          originalValues?.dockerImage &&
          availableImages.includes(originalValues.dockerImage)
        ) {
          setSelectedDockerImage(originalValues.dockerImage)
        } else {
          setSelectedDockerImage(eggDetailsRes.attributes.docker_image)
        }

        // Set up environment variables with current server values
        if (eggDetailsRes.attributes.relationships?.variables?.data) {
          const variables =
            eggDetailsRes.attributes.relationships.variables.data.map(
              (variable) => {
                // Get the current value from the server's environment
                const currentValue =
                  originalValues?.environment?.[
                    variable.attributes.env_variable
                  ]

                return {
                  id: variable.attributes.id,
                  env_variable: variable.attributes.env_variable,
                  name: variable.attributes.name,
                  description: variable.attributes.description,
                  default_value: variable.attributes.default_value,
                  user_editable: variable.attributes.user_editable,
                  rules: variable.attributes.rules,
                  value: currentValue || variable.attributes.default_value,
                }
              }
            )
          setEnvironmentVariables(variables)
        }
      } catch (error: any) {
        // Ignore abort errors
        if (error?.name === 'AbortError') {
          return
        }
        console.error('Failed to fetch egg details:', error)
        toast.error('Failed to load egg details')
      } finally {
        setLoadingEggDetails(false)
      }
    }

    fetchEggDetails()

    // Cleanup function
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [selectedNestId, selectedEggId, user?.token, eggs, originalValues])

  // Determine if the user has a custom startup command (different from their original egg's default)
  const hasCustomStartupCommand =
    originalValues?.startupCommand &&
    originalEggStartup !== null &&
    originalValues.startupCommand !== originalEggStartup

  // Handle keepStartupCommand checkbox state based on egg changes
  useEffect(() => {
    if (!selectedEggDetails || !originalValues || !hasCustomStartupCommand)
      return

    // If the user changed the egg type, reset the checkbox
    if (selectedEggId !== originalValues.egg) {
      setKeepStartupCommand(false)
      return
    }

    // If the egg is the same as original and they have a custom startup command,
    // auto-check the keepStartupCommand checkbox
    if (selectedEggId === originalValues.egg && hasCustomStartupCommand) {
      setKeepStartupCommand(true)
    }
  }, [
    selectedEggDetails,
    selectedEggId,
    originalValues,
    hasCustomStartupCommand,
  ])

  const updateEnvironmentVariable = (envVariable: string, value: string) => {
    setEnvironmentVariables((prev) =>
      prev.map((variable) =>
        variable.env_variable === envVariable
          ? { ...variable, value }
          : variable
      )
    )
  }

  const handleUpdateServer = async () => {
    if (!user?.token || !serverId || !currentServer) return

    // Validation
    const memoryNum = parseInt(memory)
    const diskNum = parseInt(disk)

    if (!memoryNum || memoryNum <= 0) {
      toast.error('Memory must be a positive number')
      return
    }

    if (!diskNum || diskNum <= 0) {
      toast.error('Disk must be a positive number')
      return
    }

    // Check if reducing below current usage
    if (currentResources) {
      const currentMemoryUsageMB = Math.ceil(
        currentResources.resources.memory_bytes / 1024 / 1024
      )
      const currentDiskUsageMB = Math.ceil(
        currentResources.resources.disk_bytes / 1024 / 1024
      )

      if (memoryNum < currentMemoryUsageMB) {
        toast.error(
          `Cannot reduce memory below current usage. Current usage: ${currentMemoryUsageMB} MB`
        )
        return
      }

      if (diskNum < currentDiskUsageMB) {
        toast.error(
          `Cannot reduce disk space below current usage. Current usage: ${currentDiskUsageMB} MB`
        )
        return
      }
    }

    try {
      setUpdating(true)
      setError(null)

      // Build update request - only include changed values
      const request: any = {
        server_id: parseInt(serverId),
      }

      // Only include changed values
      if (serverName !== originalValues.name) {
        request.name = serverName.trim()
      }

      if (memoryNum !== originalValues.memory) {
        request.memory = memoryNum
      }

      if (diskNum !== originalValues.disk) {
        request.disk = diskNum
      }

      // Only include nest/egg if they were changed
      if (
        selectedNestId !== originalValues.nest ||
        selectedEggId !== originalValues.egg
      ) {
        request.nest_id = selectedNestId
        request.egg_id = selectedEggId
      }

      // Check for Docker image changes independently
      if (
        selectedDockerImage &&
        selectedDockerImage !== originalValues.dockerImage
      ) {
        request.dockerImage = selectedDockerImage
        // API requires nest_id and egg_id when sending docker image
        // request.nest_id = selectedNestId || originalValues.nest
        // request.egg_id = selectedEggId || originalValues.egg

        // Send all current environment variables when Docker image changes
        if (environmentVariables.length > 0) {
          const allEnvVars: Record<string, string> = {}
          environmentVariables.forEach((variable) => {
            allEnvVars[variable.env_variable] =
              variable.value || variable.default_value
          })
          request.environment = allEnvVars
          request.nest_id = selectedNestId || originalValues.nest
          request.egg_id = selectedEggId || originalValues.egg
        }
      }

      // Prepare environment variables (only send changed values)
      const envVars: Record<string, string> = {}
      let hasChangedEnvVars = false

      environmentVariables.forEach((variable) => {
        const originalValue =
          originalValues.environment?.[variable.env_variable] ||
          variable.default_value
        if (variable.value !== originalValue) {
          envVars[variable.env_variable] =
            variable.value || variable.default_value
          hasChangedEnvVars = true
        }
      })

      if (hasChangedEnvVars) {
        request.environment = envVars
        // API requires nest_id and egg_id when sending environment variables
        request.nest_id = selectedNestId || originalValues.nest
        request.egg_id = selectedEggId || originalValues.egg
      }

      // Include reinstall if checked
      if (reinstall) {
        request.reinstall = true
      }

      // Include keep_startup_command if checked
      if (keepStartupCommand) {
        request.keep_startup_command = true
      }

      const response = await editServer(user.token, request)

      if (response.success) {
        toast.success('Server updated successfully!')
        router.push(`/projects/${projectId}`)
      } else {
        setError('Failed to update server. Please try again.')
      }
    } catch (error: any) {
      console.error('Failed to update server:', error)
      const errorMessage = error?.message || 'Failed to update server'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-4">
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      </div>
    )
  }

  const hasChanges = () => {
    if (!originalValues) return false

    // Check basic server properties
    if (
      serverName !== originalValues.name ||
      parseInt(memory) !== originalValues.memory ||
      parseInt(disk) !== originalValues.disk ||
      (selectedNestId !== originalValues.nest && selectedNestId !== null) ||
      (selectedEggId !== originalValues.egg && selectedEggId !== null)
    ) {
      return true
    }

    // Check environment variables for changes
    if (environmentVariables.length > 0) {
      const hasEnvChanges = environmentVariables.some((variable) => {
        const originalValue =
          originalValues.environment?.[variable.env_variable] ||
          variable.default_value
        return variable.value !== originalValue
      })

      if (hasEnvChanges) {
        return true
      }
    }

    // Check docker image changes independently
    if (
      selectedDockerImage &&
      selectedDockerImage !== originalValues.dockerImage
    ) {
      return true
    }

    // Check if keepStartupCommand state differs from expected default
    // If user has a custom startup command and unchecked the box, it's a change
    if (hasCustomStartupCommand && !keepStartupCommand) {
      return true
    }

    return false
  }

  return (
    <div className="bg-primary-foreground">
      <div className="container mx-auto p-4 space-y-8">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-4">
            <Link
              href={`/projects/${projectId}`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Edit Server</h1>
              <p className="text-muted-foreground mt-1">
                {currentServer?.name} - Project {projectId}
              </p>
            </div>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <Alert className="mb-6" variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Plan Resource Allocation and Current Resource Usage */}
        <div className="flex flex-col xl:flex-row gap-6">
          {/* Plan Resource Allocation */}
          <div className="flex-1 space-y-2 p-4 border rounded-lg">
            <h2 className="text-lg font-semibold">Resource Allocation</h2>
            <div className="space-y-2">
              <div className="space-y-1">
                <p className="text-sm">
                  <strong>Plan:</strong> {planLimits.product_name}
                </p>
                <p className="text-sm">
                  <strong>Memory:</strong> {allocatedResources.memory} MB /{' '}
                  {planLimits.memory} MB used
                  {planLimits.memory > 0 && (
                    <span className="text-muted-foreground ml-1">
                      (
                      {Math.round(
                        (allocatedResources.memory / planLimits.memory) * 100
                      )}
                      %)
                    </span>
                  )}
                </p>
                {availableMemoryForChanges > 0 ? (
                  <p className="text-xs text-green-600">
                    {availableMemoryForChanges} MB available for this server
                  </p>
                ) : (
                  <p className="text-xs text-red-600">
                    No additional memory available
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-sm">
                  <strong>Disk:</strong> {allocatedResources.disk} MB /{' '}
                  {planLimits.disk} MB used
                  {planLimits.disk > 0 && (
                    <span className="text-muted-foreground ml-1">
                      (
                      {Math.round(
                        (allocatedResources.disk / planLimits.disk) * 100
                      )}
                      %)
                    </span>
                  )}
                </p>
                {availableDiskForChanges > 0 ? (
                  <p className="text-xs text-green-600">
                    {availableDiskForChanges} MB available for this server
                  </p>
                ) : (
                  <p className="text-xs text-red-600">
                    No additional disk space available
                  </p>
                )}
              </div>
            </div>
            {availableMemoryForChanges > 0 && availableDiskForChanges > 0 && (
              <div className="mt-4 p-3 bg-green-500/10 dark:bg-green-500/20 border border-green-500/50 rounded-lg">
                <p className="text-sm text-green-800 dark:text-green-300">
                  <strong>Available for current server:</strong> Up to{' '}
                  {availableMemoryForChanges} MB of memory and{' '}
                  {availableDiskForChanges} MB of storage.
                </p>
              </div>
            )}
          </div>

          {/* Current Resource Usage */}
          {currentResources && (
            <div className="flex-1 space-y-2 p-4 border rounded-lg">
              <h2 className="text-lg font-semibold">Current Resource Usage</h2>
              <div className="space-y-2">
                <p className="text-sm">
                  <strong>Memory:</strong>{' '}
                  {Math.ceil(
                    currentResources.resources.memory_bytes / 1024 / 1024
                  )}{' '}
                  MB / {originalValues.memory} MB
                </p>
                <p className="text-sm">
                  <strong>Disk:</strong>{' '}
                  {Math.ceil(
                    currentResources.resources.disk_bytes / 1024 / 1024
                  )}{' '}
                  MB / {originalValues.disk} MB
                  {currentResources.resources.disk_bytes /
                    (originalValues.disk * 1024 * 1024) >
                    0.9 && (
                    <span className="text-red-600 ml-2">(Over 90% usage)</span>
                  )}
                </p>
                <p className="text-sm">
                  <strong>Status:</strong>{' '}
                  <span
                    className={`capitalize ${
                      currentResources.current_state === 'running'
                        ? 'text-green-600'
                        : currentResources.current_state === 'starting'
                        ? 'text-yellow-600'
                        : currentResources.current_state === 'stooping'
                        ? 'text-yellow-600'
                        : 'text-red-600'
                    }`}
                  >
                    {currentResources.current_state || 'Offline'}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
        {/* Server Configuration Form */}
        <div className="space-y-6">
          {/* Basic Server Info */}
          <div className="space-y-4">
            <h2 className="text-xl font-medium">Server Details</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="serverName">Server Name</Label>
                <Input
                  id="serverName"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  placeholder="Enter server name"
                  disabled={updating}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="memory">Memory (MB)</Label>
                  <Input
                    id="memory"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={memory}
                    onChange={(e) => {
                      const value = e.target.value
                      if (/^\d*$/.test(value)) {
                        setMemory(value)
                      }
                    }}
                    placeholder="Enter memory in MB"
                    disabled={updating}
                    className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  {currentResources &&
                    parseInt(memory) <
                      Math.ceil(
                        currentResources.resources.memory_bytes / 1024 / 1024
                      ) && (
                      <p className="text-xs text-red-600 mt-1">
                        Cannot be less than current usage:{' '}
                        {Math.ceil(
                          currentResources.resources.memory_bytes / 1024 / 1024
                        )}{' '}
                        MB
                      </p>
                    )}
                  {originalValues &&
                    memory &&
                    parseInt(memory) > availableMemoryForChanges && (
                      <p className="text-xs text-red-600 mt-1">
                        Cannot allocate more than {availableMemoryForChanges} MB
                      </p>
                    )}
                  {originalValues &&
                    memory &&
                    parseInt(memory) <= availableMemoryForChanges &&
                    parseInt(memory) <= 0 &&
                    !(
                      currentResources &&
                      parseInt(memory) <
                        Math.ceil(
                          currentResources.resources.memory_bytes / 1024 / 1024
                        )
                    ) && (
                      <p className="text-xs text-amber-600 mt-1">
                        Memory must be above 0 MB
                      </p>
                    )}
                  {originalValues &&
                    memory &&
                    parseInt(memory) <= availableMemoryForChanges &&
                    parseInt(memory) !== originalValues.memory &&
                    parseInt(memory) > 0 &&
                    !(
                      currentResources &&
                      parseInt(memory) <
                        Math.ceil(
                          currentResources.resources.memory_bytes / 1024 / 1024
                        )
                    ) && (
                      <p className="text-xs text-green-600 mt-1">
                        {parseInt(memory)} MB will be allocated(change:{' '}
                        {parseInt(memory) - originalValues.memory > 0
                          ? '+'
                          : ''}
                        {parseInt(memory) - originalValues.memory} MB)
                      </p>
                    )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="disk">Disk (MB)</Label>
                  <Input
                    id="disk"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={disk}
                    onChange={(e) => {
                      const value = e.target.value
                      if (/^\d*$/.test(value)) {
                        setDisk(value)
                      }
                    }}
                    placeholder="Enter disk space in MB"
                    disabled={updating}
                    className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  {currentResources &&
                    parseInt(disk) <
                      Math.ceil(
                        currentResources.resources.disk_bytes / 1024 / 1024
                      ) && (
                      <p className="text-xs text-red-600 mt-1">
                        Cannot be less than current usage:{' '}
                        {Math.ceil(
                          currentResources.resources.disk_bytes / 1024 / 1024
                        )}{' '}
                        MB
                      </p>
                    )}
                  {originalValues &&
                    disk &&
                    parseInt(disk) > availableDiskForChanges && (
                      <p className="text-xs text-red-600 mt-1">
                        Cannot allocate more than {availableDiskForChanges} MB
                        (available)
                      </p>
                    )}
                  {originalValues &&
                    disk &&
                    parseInt(disk) <= availableDiskForChanges &&
                    parseInt(disk) <= 0 &&
                    !(
                      currentResources &&
                      parseInt(disk) <
                        Math.ceil(
                          currentResources.resources.disk_bytes / 1024 / 1024
                        )
                    ) && (
                      <p className="text-xs text-amber-600 mt-1">
                        Disk space must be above 0 MB
                      </p>
                    )}
                  {originalValues &&
                    disk &&
                    parseInt(disk) <= availableDiskForChanges &&
                    parseInt(disk) !== originalValues.disk &&
                    parseInt(disk) > 0 &&
                    !(
                      currentResources &&
                      parseInt(disk) <
                        Math.ceil(
                          currentResources.resources.disk_bytes / 1024 / 1024
                        )
                    ) && (
                      <p className="text-xs text-green-600 mt-1">
                        {parseInt(disk)} MB will be allocated (change:{' '}
                        {parseInt(disk) - originalValues.disk > 0 ? '+' : ''}
                        {parseInt(disk) - originalValues.disk} MB)
                      </p>
                    )}
                </div>
              </div>
            </div>
          </div>

          {/* Change Software (Nest/Egg) */}
          <div className="space-y-4">
            {/* Nest Selection */}
            <NestSelector
              nests={nests}
              selectedNestId={selectedNestId}
              onSelectNest={(nestId) => {
                setSelectedNestId(nestId)
                // If changing to a different nest, clear egg selection
                if (nestId !== originalValues.nest) {
                  setSelectedEggId(null)
                  setEggs([])
                  setSelectedEggDetails(null)
                  setSelectedDockerImage('')
                  setEnvironmentVariables([])
                } else {
                  // If going back to original nest, restore original egg
                  setSelectedEggId(originalValues.egg)
                }
              }}
            />

            {/* Egg Selection */}
            {selectedNestId && (
              <EggSelector
                eggs={eggs}
                selectedEggId={selectedEggId}
                onSelectEgg={setSelectedEggId}
                loading={loadingEggs}
              />
            )}

            {/* Docker Image & Environment Variables */}
            {selectedEggId && (
              <>
                {loadingEggDetails ? (
                  <div className="py-8">
                    <div className="flex justify-center">
                      <Spinner />
                    </div>
                  </div>
                ) : selectedEggDetails ? (
                  <>
                    {/* Docker Image Selection */}
                    <DockerImageSelector
                      dockerImages={selectedEggDetails.docker_images}
                      selectedImage={selectedDockerImage}
                      onSelectImage={setSelectedDockerImage}
                      selectedNestId={selectedNestId || 0}
                    />

                    {/* Environment Variables */}
                    {environmentVariables.length > 0 && (
                      <EnvironmentVariables
                        variables={environmentVariables}
                        onChange={updateEnvironmentVariable}
                        disabled={updating}
                      />
                    )}

                    {/* Startup Command Preview */}
                    <div className="space-y-2">
                      <h2 className="text-xl font-medium">
                        Startup Command Preview
                      </h2>

                      {/* Keep Current Startup Command Checkbox - only show if user has a custom startup command */}
                      {hasCustomStartupCommand && (
                        <div className="p-4 border border-blue-500/50 bg-blue-500/10 dark:bg-blue-500/20 rounded-lg">
                          <div className="flex items-start space-x-3">
                            <input
                              type="checkbox"
                              id="keepStartupCommand"
                              checked={keepStartupCommand}
                              onChange={(e) =>
                                setKeepStartupCommand(e.target.checked)
                              }
                              className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-border rounded"
                              disabled={updating}
                            />
                            <div className="flex-1">
                              <Label
                                htmlFor="keepStartupCommand"
                                className="text-blue-800 dark:text-blue-300 font-medium cursor-pointer"
                              >
                                Keep current startup command
                              </Label>
                              <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                                Your server has a custom startup command that
                                differs from the default. Check this option to
                                retain your current startup command instead of
                                using the egg&apos;s default.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <pre className="p-4 bg-muted/50 border rounded-lg overflow-x-auto font-mono text-sm whitespace-pre-wrap">
                        {(() => {
                          // Use the original startup command if keepStartupCommand is checked
                          let command = keepStartupCommand
                            ? originalValues?.startupCommand || ''
                            : selectedEggDetails.startup || ''
                          environmentVariables.forEach((variable) => {
                            const placeholder = `{{${variable.env_variable}}}`
                            const value =
                              variable.value || variable.default_value || ''
                            command = command.replace(
                              new RegExp(placeholder, 'g'),
                              value
                            )
                          })
                          return command || 'No startup command available'
                        })()}
                      </pre>
                    </div>
                  </>
                ) : null}
              </>
            )}
          </div>

          {/* Reinstall Option */}
          <div className="space-y-4">
            <div className="p-4 border border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20 rounded-lg">
              <div className="flex items-start space-x-3">
                <input
                  type="checkbox"
                  id="reinstall"
                  checked={reinstall}
                  onChange={(e) => setReinstall(e.target.checked)}
                  className="mt-1 h-4 w-4 text-amber-600 focus:ring-amber-500 border-border rounded"
                  disabled={updating}
                />
                <div className="flex-1">
                  <Label
                    htmlFor="reinstall"
                    className="text-amber-800 dark:text-amber-300 font-medium cursor-pointer"
                  >
                    Re-run installation script
                  </Label>
                  <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                    Check this option to run the installation script based on
                    the environmental variables you’ve just set. Your server
                    will stop, and then, run the installation script. If you
                    don’t want to do this now, you can always run the
                    installation script later in the server Settings tab. Some
                    files may be overwritten during this process.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Update Button */}
          <div className="flex justify-end gap-4">
            <Button variant="outline" asChild>
              <Link href={`/projects/${projectId}`}>Cancel</Link>
            </Button>
            <Button
              onClick={handleUpdateServer}
              disabled={
                updating ||
                !serverName.trim() ||
                !memory ||
                !disk ||
                !hasChanges() ||
                (currentResources
                  ? parseInt(memory) <
                      Math.ceil(
                        currentResources.resources.memory_bytes / 1024 / 1024
                      ) ||
                    parseInt(disk) <
                      Math.ceil(
                        currentResources.resources.disk_bytes / 1024 / 1024
                      )
                  : false)
              }
            >
              {updating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Update Server
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
