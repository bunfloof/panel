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
import getAccessibleServers from '@/api/v1/client/getAccessibleServers'
import getPlan from '@/api/v1/billing/getPlan'
import getNests from '@/api/v1/application/getNests'
import getEggs from '@/api/v1/application/getEggs'
import getEggDetails from '@/api/v1/application/getEggDetails'
import createServer from '@/api/v1/application/createServer'
import { NestSelector } from './components/NestSelector'
import { EggSelector } from './components/EggSelector'
import { DockerImageSelector } from './components/DockerImageSelector'
import { EnvironmentVariables } from './components/EnvironmentVariables'
import { SubuserSelector } from './components/SubuserSelector'

interface ServerLimits {
  memory: number
  disk: number
  product_name: string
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

interface SubuserSelection {
  user_uuid: string
  permissions: string[]
  draegon_permissions: string[]
}

export default function CreateServerPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params?.id as string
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
  const [selectedSubusers, setSelectedSubusers] = useState<SubuserSelection[]>(
    []
  )

  // Loading states
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [loadingEggs, setLoadingEggs] = useState(false)
  const [loadingEggDetails, setLoadingEggDetails] = useState(false)

  // Data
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

  type Nest = {
    attributes: {
      id: number
      name: string
      description: string
    }
  }

  type Egg = {
    attributes: {
      id: number
      name: string
      description: string
    }
  }

  type EggDetails = {
    id: number
    name: string
    description: string
    startup: string
    docker_image: string
    docker_images: Record<string, string>
    relationships?: {
      variables?: {
        data: Array<{
          attributes: {
            name: string
            env_variable: string
            default_value: string
            description: string
            rules: string
          }
        }>
      }
    }
  }

  const [nests, setNests] = useState<Nest[]>([])
  const [eggs, setEggs] = useState<Egg[]>([])
  const [selectedEggDetails, setSelectedEggDetails] =
    useState<EggDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mainServerUuid, setMainServerUuid] = useState<string | null>(null)

  // Calculate available resources
  const availableMemory = planLimits.memory - allocatedResources.memory
  const availableDisk = planLimits.disk - allocatedResources.disk

  // Fetch initial data
  useEffect(() => {
    if (!user?.token) return

    const fetchInitialData = async () => {
      try {
        setLoading(true)
        setError(null)

        // Fetch servers, plan, and nests in parallel
        const [serversRes, planRes, nestsRes] = await Promise.all([
          getAccessibleServers(user.token!, projectId),
          getPlan(user.token!, projectId),
          getNests(user.token!),
        ])

        // Use the main server (external_id exactly matches project ID) for subusers
        const mainServer = serversRes.data.find(
          (server) => server.attributes.external_id === projectId
        )
        if (mainServer) {
          setMainServerUuid(mainServer.attributes.uuid)
        }

        // Calculate allocated resources
        const totalMemory = serversRes.data.reduce(
          (sum, server) => sum + server.attributes.limits.memory,
          0
        )
        const totalDisk = serversRes.data.reduce(
          (sum, server) => sum + server.attributes.limits.disk,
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
        setError('Failed to load server creation data. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchInitialData()
  }, [user?.token, projectId])

  // Fetch eggs when nest is selected
  useEffect(() => {
    if (!selectedNestId || !user?.token) return

    const fetchEggs = async () => {
      try {
        setLoadingEggs(true)
        // No need to clear here since we're clearing in onSelectNest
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

  // Fetch egg details when egg is selected
  useEffect(() => {
    if (!selectedNestId || !selectedEggId || !user?.token) return

    // Verify that the selected egg belongs to the current nest
    const eggBelongsToNest = eggs.some(
      (egg) => egg.attributes.id === selectedEggId
    )

    if (!eggBelongsToNest) {
      // Clear selection if egg doesn't belong to current nest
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
        setSelectedEggDetails(null)
        setSelectedDockerImage('')
        setEnvironmentVariables([])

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

        // Set default docker image
        setSelectedDockerImage(eggDetailsRes.attributes.docker_image)

        // Set up environment variables
        if (eggDetailsRes.attributes.relationships?.variables?.data) {
          const variables =
            eggDetailsRes.attributes.relationships.variables.data.map(
              (variable) => ({
                id: variable.attributes.id,
                env_variable: variable.attributes.env_variable,
                name: variable.attributes.name,
                description: variable.attributes.description,
                default_value: variable.attributes.default_value,
                user_editable: variable.attributes.user_editable,
                rules: variable.attributes.rules,
                value: variable.attributes.default_value,
              })
            )
          setEnvironmentVariables(variables)
        }
      } catch (error: unknown) {
        // Ignore abort errors
        if (error instanceof Error && error.name === 'AbortError') {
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
  }, [selectedNestId, selectedEggId, user?.token, eggs])

  const updateEnvironmentVariable = (envVariable: string, value: string) => {
    setEnvironmentVariables((prev) =>
      prev.map((variable) =>
        variable.env_variable === envVariable
          ? { ...variable, value }
          : variable
      )
    )
  }

  const handleCreateServer = async () => {
    if (!user?.token) return

    // Validation
    if (!serverName.trim()) {
      toast.error('Server name is required')
      return
    }

    const memoryNum = parseInt(memory)
    const diskNum = parseInt(disk)

    if (!memoryNum || memoryNum <= 0) {
      toast.error('Memory must be greater than 0 MB')
      return
    }

    if (!diskNum || diskNum <= 0) {
      toast.error('Disk must be greater than 0 MB')
      return
    }

    if (memoryNum > availableMemory) {
      toast.error(
        `Not enough memory available. You can allocate up to ${availableMemory} MB`
      )
      return
    }

    if (diskNum > availableDisk) {
      toast.error(
        `Not enough disk space available. You can allocate up to ${availableDisk} MB`
      )
      return
    }

    if (!selectedNestId || !selectedEggId) {
      toast.error('Please select a nest and egg')
      return
    }

    try {
      setCreating(true)
      setError(null)

      // Prepare environment variables (only send non-default values)
      const envVars: Record<string, string> = {}
      environmentVariables.forEach((variable) => {
        if (variable.value && variable.value !== variable.default_value) {
          envVars[variable.env_variable] = variable.value
        }
      })

      const request = {
        external_id: projectId,
        name: serverName.trim(),
        memory: memoryNum,
        disk: diskNum,
        nest: selectedNestId,
        egg: selectedEggId,
        dockerImage:
          selectedDockerImage !== selectedEggDetails?.docker_image
            ? selectedDockerImage
            : undefined,
        environment: Object.keys(envVars).length > 0 ? envVars : undefined,
        subusers: selectedSubusers.length > 0 ? selectedSubusers : undefined,
      }

      const response = await createServer(user.token, request)

      if (response.success) {
        toast.success('Server created successfully!')
        router.push(`/projects/${projectId}`)
      } else {
        setError('Failed to create server. Please try again.')
      }
    } catch (error: unknown) {
      console.error('Failed to create server:', error)
      let errorMessage = 'Failed to create server'

      if (error && typeof error === 'object') {
        const errorObj = error as {
          response?: {
            data?: {
              message?: string
            }
          }
          message?: string
        }

        errorMessage =
          errorObj.response?.data?.message ||
          errorObj.message ||
          'Failed to create server'
      }
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setCreating(false)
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

  return (
    <div className=" bg-primary-foreground">
      <div className="mx-auto p-4 space-y-8 container">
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
              <h1 className="text-2xl font-bold">Create Server</h1>
              <p className="text-muted-foreground mt-1">Project {projectId}</p>
            </div>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <Alert className="mb-6" variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Resource Allocation Info */}
        <div className="space-y-2 p-4 border rounded-lg">
          <h2 className="text-lg font-semibold">Resource Allocation</h2>
          <div className="space-y-2">
            <div className="space-y-1">
              <p className="text-sm">
                <strong>Plan:</strong> {planLimits.product_name}
              </p>
              <p className="text-sm">
                <strong>Memory:</strong> {allocatedResources.memory} MB /{' '}
                {planLimits.memory} MB
              </p>
              {availableMemory > 0 ? (
                <p className="text-xs text-green-600">
                  {availableMemory} MB available for allocation
                </p>
              ) : (
                <p className="text-xs text-red-600">No memory available</p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-sm">
                <strong>Storage:</strong> {allocatedResources.disk} MB /{' '}
                {planLimits.disk} MB
              </p>
              {availableDisk > 0 ? (
                <p className="text-xs text-green-600">
                  {availableDisk} MB available for allocation
                </p>
              ) : (
                <p className="text-xs text-red-600">
                  No storage space available
                </p>
              )}
            </div>
          </div>

          {(availableMemory <= 0 || availableDisk <= 0) && (
            <Alert className="mt-4" variant="destructive">
              <AlertDescription>
                You don&apos;t have enough resources available. Please edit
                existing servers to free up resources before creating a new one.
              </AlertDescription>
            </Alert>
          )}

          {availableMemory > 0 && availableDisk > 0 && (
            <div className="mt-4 p-3 bg-green-500/10 dark:bg-green-500/20 border border-green-500/50 rounded-lg">
              <p className="text-sm text-green-800 dark:text-green-300">
                <strong>Available for new server:</strong> Up to{' '}
                {availableMemory} MB of memory and {availableDisk} MB of
                storage.
              </p>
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
                  disabled={creating}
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
                    disabled={creating || availableMemory <= 0}
                  />
                  {availableMemory <= 0 && (
                    <p className="text-xs text-red-600">
                      No memory available for allocation
                    </p>
                  )}
                  {availableMemory > 0 &&
                    memory &&
                    parseInt(memory) > availableMemory && (
                      <p className="text-xs text-red-600">
                        Cannot allocate more than {availableMemory} MB
                        (available)
                      </p>
                    )}
                  {availableMemory > 0 &&
                    memory &&
                    parseInt(memory) <= availableMemory &&
                    parseInt(memory) <= 0 && (
                      <p className="text-xs text-amber-600">
                        Memory must be above 0 MB
                      </p>
                    )}
                  {availableMemory > 0 &&
                    memory &&
                    parseInt(memory) <= availableMemory &&
                    parseInt(memory) > 0 && (
                      <p className="text-xs text-green-600">
                        {parseInt(memory)} MB will be allocated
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
                    disabled={creating || availableDisk <= 0}
                  />
                  {availableDisk <= 0 && (
                    <p className="text-xs text-red-600">
                      No disk space available for allocation
                    </p>
                  )}
                  {availableDisk > 0 &&
                    disk &&
                    parseInt(disk) > availableDisk && (
                      <p className="text-xs text-red-600">
                        Cannot allocate more than {availableDisk} MB (available)
                      </p>
                    )}
                  {availableDisk > 0 &&
                    disk &&
                    parseInt(disk) <= availableDisk &&
                    parseInt(disk) <= 0 && (
                      <p className="text-xs text-amber-600">
                        Disk space must be above 0 MB
                      </p>
                    )}
                  {availableDisk > 0 &&
                    disk &&
                    parseInt(disk) <= availableDisk &&
                    parseInt(disk) > 0 && (
                      <p className="text-xs text-green-600">
                        {parseInt(disk)} MB will be allocated
                      </p>
                    )}
                </div>
              </div>
            </div>
          </div>

          {/* Nest Selection */}
          <NestSelector
            nests={nests}
            selectedNestId={selectedNestId}
            onSelectNest={(nestId) => {
              setSelectedNestId(nestId)
              // Clear egg selection immediately when nest changes
              setSelectedEggId(null)
              setEggs([])
              setSelectedEggDetails(null)
              setSelectedDockerImage('')
              setEnvironmentVariables([])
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
                      disabled={creating}
                    />
                  )}

                  {/* Startup Command Preview */}
                  <div className="space-y-2">
                    <h2 className="text-xl font-medium">
                      Startup Command Preview
                    </h2>
                    <pre className="p-4 bg-muted/50 border rounded-lg overflow-x-auto font-mono text-sm whitespace-pre-wrap">
                      {(() => {
                        let command = selectedEggDetails.startup || ''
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

          {/* Subuser Selection */}
          {mainServerUuid && (
            <SubuserSelector
              mainServerUuid={mainServerUuid}
              disabled={creating}
              onChange={setSelectedSubusers}
            />
          )}

          {/* Create Button */}
          <div className="flex justify-end gap-4">
            <Button variant="outline" asChild>
              <Link href={`/projects/${projectId}`}>Cancel</Link>
            </Button>
            <Button
              onClick={handleCreateServer}
              disabled={
                creating ||
                !serverName.trim() ||
                !memory ||
                !disk ||
                !selectedNestId ||
                !selectedEggId ||
                availableMemory <= 0 ||
                availableDisk <= 0
              }
            >
              {creating && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Server
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
