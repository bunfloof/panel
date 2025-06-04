'use client'

import { useState, useEffect } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useUserStore } from '@/stores/userStore'
import { useServerStore } from '@/stores/serverStore'
import getServer from '@/api/v1/application/getServer'
import getEggDetails from '@/api/v1/application/getEggDetails'
import installModpack from '@/api/v1/modpacks/installModpack'
import { getModFile } from '@/api/v1/curseforge'
import { modpackConfig } from '@/config/modpack'
import { ModpackHeader } from './components/ModpackHeader'
import { DockerImageSelector } from './components/DockerImageSelector'
import { EnvironmentVariables } from './components/EnvironmentVariables'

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

export default function InstallModpackPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const serverId = params.id as string
  const { data: user } = useUserStore()
  const { server } = useServerStore()

  // URL parameters
  const urlProjectId = searchParams.get('project_id')
  const urlVersionId = searchParams.get('version_id')

  // Form state
  const [projectId, setProjectId] = useState(urlProjectId || '')
  const [versionId, setVersionId] = useState(urlVersionId || '')
  const [selectedDockerImage, setSelectedDockerImage] = useState('')
  const [environmentVariables, setEnvironmentVariables] = useState<
    EnvironmentVariable[]
  >([])

  // Loading states
  const [loading, setLoading] = useState(true)
  const [installing, setInstalling] = useState(false)
  const [loadingEggDetails, setLoadingEggDetails] = useState(false)
  const [autoSettingDockerImage, setAutoSettingDockerImage] = useState(false)

  // Data
  const [currentServer, setCurrentServer] = useState<any>(null)
  const [eggDetails, setEggDetails] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  // Fetch initial server data
  useEffect(() => {
    if (!user?.token || !server?.internalId) {
      return
    }

    const fetchServerData = async () => {
      try {
        setLoading(true)
        setError(null)

        const serverRes = await getServer(
          user.token!,
          parseInt(String(server.internalId))
        )
        const serverData = serverRes.attributes
        setCurrentServer(serverData)
      } catch (error) {
        console.error('Failed to fetch server data:', error)
        setError('Failed to load server data. Please try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchServerData()
  }, [user?.token, server?.internalId])

  // Fetch egg details when component loads
  useEffect(() => {
    if (!user?.token) return

    const fetchEggDetails = async () => {
      try {
        setLoadingEggDetails(true)
        const { nestId, eggId } = modpackConfig.curseforge

        const eggDetailsRes = await getEggDetails(user.token!, nestId, eggId)
        setEggDetails(eggDetailsRes.attributes)

        // Set default docker image
        setSelectedDockerImage(eggDetailsRes.attributes.docker_image)

        // Set up environment variables
        if (eggDetailsRes.attributes.relationships?.variables?.data) {
          const variables =
            eggDetailsRes.attributes.relationships.variables.data.map(
              (variable: any) => {
                let value = variable.attributes.default_value

                // If server is already on CurseForge egg, prefill with current values
                if (
                  currentServer &&
                  currentServer.nest === nestId &&
                  currentServer.egg === eggId
                ) {
                  const currentValue =
                    currentServer.container.environment?.[
                      variable.attributes.env_variable
                    ]
                  if (currentValue) {
                    value = currentValue
                  }
                }

                // Override with URL parameters
                if (
                  variable.attributes.env_variable === 'PROJECT_ID' &&
                  urlProjectId
                ) {
                  value = urlProjectId
                }
                if (
                  variable.attributes.env_variable === 'VERSION_ID' &&
                  urlVersionId
                ) {
                  value = urlVersionId
                }

                return {
                  id: variable.attributes.id,
                  env_variable: variable.attributes.env_variable,
                  name: variable.attributes.name,
                  description: variable.attributes.description,
                  default_value: variable.attributes.default_value,
                  user_editable: variable.attributes.user_editable,
                  rules: variable.attributes.rules,
                  value,
                }
              }
            )
          setEnvironmentVariables(variables)
        }
      } catch (error) {
        console.error('Failed to fetch egg details:', error)
        toast.error('Failed to load CurseForge egg details')
      } finally {
        setLoadingEggDetails(false)
      }
    }

    fetchEggDetails()
  }, [user?.token, currentServer, urlProjectId, urlVersionId])

  // Auto-detect Java version when project_id and version_id are set
  useEffect(() => {
    const autoDetectJavaVersion = async () => {
      if (!projectId || !versionId || versionId === 'latest' || !eggDetails)
        return

      try {
        setAutoSettingDockerImage(true)
        const modFileRes = await getModFile(
          parseInt(projectId),
          parseInt(versionId)
        )
        const gameVersions = modFileRes.data.gameVersions

        // Find Minecraft version
        const minecraftVersion = gameVersions.find((version: string) =>
          /^\d+\.\d+(\.\d+)?$/.test(version)
        )

        if (minecraftVersion) {
          const versionParts = minecraftVersion.split('.').map(Number)
          const major = versionParts[0]
          const minor = versionParts[1]
          const patch = versionParts[2] || 0

          let targetJavaVersion = 'Java 8'

          // Java version logic
          if (major > 1 || (major === 1 && minor >= 20)) {
            if (minor >= 20 && (patch >= 5 || minor > 20)) {
              targetJavaVersion = 'Java 21'
            } else if (minor >= 18) {
              targetJavaVersion = 'Java 17'
            }
          }

          // Find the corresponding docker image
          const dockerImages = eggDetails.docker_images
          const targetImage = dockerImages[targetJavaVersion]

          if (targetImage) {
            setSelectedDockerImage(targetImage)
            toast.success(
              `Automatically selected ${targetJavaVersion} for Minecraft ${minecraftVersion}`
            )
          }
        }
      } catch (error) {
        console.error('Failed to auto-detect Java version:', error)
        // Don't show error toast, just fail silently
      } finally {
        setAutoSettingDockerImage(false)
      }
    }

    autoDetectJavaVersion()
  }, [projectId, versionId, eggDetails])

  const updateEnvironmentVariable = (envVariable: string, value: string) => {
    setEnvironmentVariables((prev) =>
      prev.map((variable) =>
        variable.env_variable === envVariable
          ? { ...variable, value }
          : variable
      )
    )

    // Update form state for project_id and version_id
    if (envVariable === 'PROJECT_ID') {
      setProjectId(value)
    }
    if (envVariable === 'VERSION_ID') {
      setVersionId(value)
    }
  }

  const handleInstallModpack = async () => {
    if (!user?.token || !server?.internalId || !currentServer) return

    // Validation
    const projectIdValue = environmentVariables.find(
      (v) => v.env_variable === 'PROJECT_ID'
    )?.value

    if (!projectIdValue) {
      toast.error('Project ID is required')
      return
    }

    if (!selectedDockerImage) {
      toast.error('Please select a Docker image')
      return
    }

    try {
      setInstalling(true)
      setError(null)

      // Prepare environment variables
      const envVars: Record<string, string> = {}
      environmentVariables.forEach((variable) => {
        envVars[variable.env_variable] =
          variable.value || variable.default_value
      })

      const request = {
        server_id: parseInt(String(server.internalId)),
        nest_id: modpackConfig.curseforge.nestId,
        egg_id: modpackConfig.curseforge.eggId,
        dockerImage: selectedDockerImage,
        environment: envVars,
      }

      const response = await installModpack(user.token, request)

      if (response.success) {
        toast.success('Modpack installation started successfully!')
        router.push(`/server/${serverId}`)
      } else {
        setError('Failed to install modpack. Please try again.')
      }
    } catch (error: any) {
      console.error('Failed to install modpack:', error)
      const errorMessage = error?.message || 'Failed to install modpack'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setInstalling(false)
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

  const projectIdNum = parseInt(projectId)
  const showModpackHeader = projectId && !isNaN(projectIdNum)

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="mb-4">
          <Link href={`/server/${serverId}/mods/curseforge`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Mods
          </Link>
        </Button>

        <h1 className="text-3xl font-bold mb-2">Install CurseForge Modpack</h1>
        <p className="text-muted-foreground">
          Configure and install a modpack from CurseForge on your server.
        </p>
      </div>

      {error && (
        <Alert className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Modpack Header */}
      {showModpackHeader && (
        <div className="mb-6">
          <ModpackHeader projectId={projectIdNum} />
        </div>
      )}

      {loadingEggDetails ? (
        <div className="flex justify-center py-12">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">
              Loading modpack configuration...
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Environment Variables */}
          {environmentVariables.length > 0 && (
            <EnvironmentVariables
              variables={environmentVariables}
              onChange={updateEnvironmentVariable}
              disabled={installing}
            />
          )}

          {/* Docker Image Selector */}
          {eggDetails && (
            <div className="relative">
              <DockerImageSelector
                dockerImages={eggDetails.docker_images}
                selectedImage={selectedDockerImage}
                onSelectImage={setSelectedDockerImage}
                selectedNestId={modpackConfig.curseforge.nestId}
              />
              {autoSettingDockerImage && (
                <div className="absolute top-0 right-0 flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Auto-detecting...
                </div>
              )}
            </div>
          )}

          {/* Install Button */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={handleInstallModpack}
              disabled={installing}
              size="lg"
            >
              {installing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Installing Modpack...
                </>
              ) : (
                'Install Modpack'
              )}
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href={`/server/${serverId}/mods/curseforge`}>Cancel</Link>
            </Button>
          </div>

          {/* Warning */}
          <Alert>
            <AlertDescription>
              <strong>Warning:</strong> Installing a modpack will reinstall your
              server and replace all existing files. Make sure to backup any
              important data before proceeding.
            </AlertDescription>
          </Alert>
        </div>
      )}
    </div>
  )
}
