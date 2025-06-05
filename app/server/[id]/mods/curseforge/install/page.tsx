'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useUserStore } from '@/stores/userStore'
import { useServerStore } from '@/stores/serverStore'
import getServer from '@/api/v1/application/getServer'
import getEggDetails from '@/api/v1/application/getEggDetails'
import installModpack from '@/api/v1/modpacks/installModpack'
import { getModFile, getMod } from '@/api/v1/curseforge'
import { modpackConfig } from '@/config/modpack'
import { ModpackHeader } from './components/ModpackHeader'
import { DockerImageSelector } from './components/DockerImageSelector'
import { EnvironmentVariables } from './components/EnvironmentVariables'
import { FileDetailsCard } from './components/FileDetailsCard'
import { ModpackMode } from './components/ModpackMode'
import { DeletionOptions, DeletionOption } from './components/DeletionOptions'
import {
  MiniFileManager,
  validateWorldDeletion,
} from './components/MiniFileManager'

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

  // New component states
  const [installMode, setInstallMode] = useState<'install' | 'update' | null>(
    null
  )
  const [deletionOptions, setDeletionOptions] = useState<DeletionOption[]>([])
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [worldFolders, setWorldFolders] = useState<string[]>([])
  const [worldConfirmation, setWorldConfirmation] = useState('')

  // Loading states
  const [loading, setLoading] = useState(true)
  const [installing, setInstalling] = useState(false)
  const [loadingEggDetails, setLoadingEggDetails] = useState(false)
  const [autoSettingDockerImage, setAutoSettingDockerImage] = useState(false)

  // Data
  const [currentServer, setCurrentServer] = useState<{
    nest: number
    egg: number
    container: { environment?: Record<string, string> }
  } | null>(null)
  const [eggDetails, setEggDetails] = useState<{
    docker_image: string
    docker_images: Record<string, string>
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [modpackName, setModpackName] = useState<string>('')

  // Ref to track Java auto-detection to prevent duplicate runs
  const javaDetectionRef = useRef<string>('')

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

  // Fetch modpack name when projectId changes
  useEffect(() => {
    const fetchModpackName = async () => {
      if (!projectId || isNaN(parseInt(projectId))) {
        setModpackName('')
        return
      }

      try {
        const modData = await getMod(parseInt(projectId))
        setModpackName(modData.data.name)
      } catch (error) {
        console.error('Failed to fetch modpack name:', error)
        setModpackName('')
      }
    }

    fetchModpackName()
  }, [projectId])

  // Fetch egg details when component loads
  useEffect(() => {
    if (!user?.token) return

    const fetchEggDetails = async () => {
      try {
        setLoadingEggDetails(true)
        const { nestId, eggId } = modpackConfig.curseforge

        const eggDetailsRes = await getEggDetails(user.token!, nestId, eggId)
        setEggDetails(eggDetailsRes.attributes)

        // Set default docker image only if no image is currently selected
        if (!selectedDockerImage) {
          console.log(
            'Setting default docker image:',
            eggDetailsRes.attributes.docker_image
          )
          setSelectedDockerImage(eggDetailsRes.attributes.docker_image)
        } else {
          console.log(
            'Skipping default docker image setting, already have:',
            selectedDockerImage
          )
        }

        // Set up environment variables
        if (eggDetailsRes.attributes.relationships?.variables?.data) {
          const variables =
            eggDetailsRes.attributes.relationships.variables.data.map(
              (variable: {
                attributes: {
                  id: number
                  env_variable: string
                  name: string
                  description: string
                  default_value: string
                  user_editable: boolean
                  rules: string
                }
              }) => {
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

          // Update projectId and versionId state from the loaded environment variables
          const projectIdVar = variables.find(
            (v) => v.env_variable === 'PROJECT_ID'
          )
          const versionIdVar = variables.find(
            (v) => v.env_variable === 'VERSION_ID'
          )

          if (projectIdVar?.value && projectIdVar.value !== projectId) {
            console.log(
              'Setting projectId from environment variable:',
              projectIdVar.value
            )
            setProjectId(projectIdVar.value)
          }

          if (versionIdVar?.value && versionIdVar.value !== versionId) {
            console.log(
              'Setting versionId from environment variable:',
              versionIdVar.value
            )
            setVersionId(versionIdVar.value)
          }
        }
      } catch (error) {
        console.error('Failed to fetch egg details:', error)
        toast.error('Failed to load CurseForge egg details')
      } finally {
        setLoadingEggDetails(false)
      }
    }

    fetchEggDetails()
  }, [
    user?.token,
    currentServer,
    urlProjectId,
    urlVersionId,
    selectedDockerImage,
    projectId,
    versionId,
  ])

  // Auto-detect Java version when project_id and version_id are set (FIXED: prevent duplicate runs)
  useEffect(() => {
    const autoDetectJavaVersion = async () => {
      if (!projectId || !versionId || versionId === 'latest' || !eggDetails)
        return

      // Create unique key for this detection run
      const detectionKey = `${projectId}-${versionId}-${
        selectedDockerImage || 'none'
      }`

      // Skip if we already processed this combination
      if (javaDetectionRef.current === detectionKey) {
        return
      }

      // Only auto-detect if no docker image is selected yet
      if (selectedDockerImage) {
        javaDetectionRef.current = detectionKey
        return
      }

      javaDetectionRef.current = detectionKey

      try {
        setAutoSettingDockerImage(true)
        console.log('Auto-detecting Java version for:', {
          projectId,
          versionId,
        })

        const modFileRes = await getModFile(
          parseInt(projectId),
          parseInt(versionId)
        )
        const gameVersions = modFileRes.data.gameVersions
        console.log('Game versions found:', gameVersions)

        // Find Minecraft version
        const minecraftVersion = gameVersions.find((version: string) =>
          /^\d+\.\d+(\.\d+)?$/.test(version)
        )
        console.log('Minecraft version detected:', minecraftVersion)

        if (minecraftVersion) {
          const versionParts = minecraftVersion.split('.').map(Number)
          const major = versionParts[0]
          const minor = versionParts[1]
          const patch = versionParts[2] || 0

          console.log('Version parts:', { major, minor, patch })

          let targetJavaVersion = 'Java 8'

          // Java version logic - fixed and more explicit
          if (major > 1) {
            // Versions like 2.x.x should use Java 21
            targetJavaVersion = 'Java 21'
          } else if (major === 1) {
            if (minor >= 21) {
              targetJavaVersion = 'Java 21'
            } else if (minor === 20 && patch >= 5) {
              targetJavaVersion = 'Java 21'
            } else if (minor >= 18) {
              targetJavaVersion = 'Java 17'
            } else if (minor >= 17) {
              targetJavaVersion = 'Java 17'
            }
            // else stay with Java 8 for 1.16 and below
          }

          console.log('Target Java version:', targetJavaVersion)

          // Find the corresponding docker image - handle case sensitivity
          const dockerImages = eggDetails.docker_images
          console.log('Available docker images:', Object.keys(dockerImages))

          // Try exact match first, then case-insensitive match
          let targetImage = dockerImages[targetJavaVersion]

          if (!targetImage) {
            // Try case-insensitive search
            const imageKey = Object.keys(dockerImages).find(
              (key) => key.toLowerCase() === targetJavaVersion.toLowerCase()
            )
            if (imageKey) {
              targetImage = dockerImages[imageKey]
              console.log(
                `Found case-insensitive match: "${imageKey}" for "${targetJavaVersion}"`
              )
            }
          }

          console.log('Target image:', targetImage)

          if (targetImage) {
            console.log('Auto-detection setting docker image to:', targetImage)
            setSelectedDockerImage(targetImage)
            toast.success(
              `Automatically selected ${targetJavaVersion} for Minecraft ${minecraftVersion}`
            )
          } else {
            console.warn(
              'Target Java version not found in available docker images'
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
  }, [projectId, versionId, eggDetails, selectedDockerImage])

  // Auto-select deletion options based on install mode
  useEffect(() => {
    if (installMode === 'install') {
      setDeletionOptions(['everything'])
    } else if (installMode === 'update') {
      setDeletionOptions(['keep-configs', 'keep-world'])
    }
  }, [installMode])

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

    if (!installMode) {
      toast.error('Please select an installation mode')
      return
    }

    // Validate world deletion confirmation
    if (
      !validateWorldDeletion(selectedFiles, worldFolders, worldConfirmation)
    ) {
      toast.error('Please confirm world folder deletion by typing "I agree"')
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
        // Only send filesToDelete as requested
        filesToDelete: selectedFiles.length > 0 ? selectedFiles : undefined,
      }

      const response = await installModpack(user.token, request)

      if (response.success) {
        toast.success('Modpack installation started successfully!')

        // Immediately update server state to show installing
        const serverStore = useServerStore.getState()
        if (serverStore.server) {
          const updatedServer = {
            ...serverStore.server,
            isInstalling: true,
          }
          serverStore.setServer(updatedServer)
        }

        router.push(`/server/${serverId}`)
      } else {
        setError('Failed to install modpack. Please try again.')
      }
    } catch (error: unknown) {
      console.error('Failed to install modpack:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to install modpack'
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
  const versionIdNum = parseInt(versionId)
  const showModpackHeader = projectId && !isNaN(projectIdNum)
  const showFileDetails =
    projectId &&
    versionId &&
    !isNaN(projectIdNum) &&
    !isNaN(versionIdNum) &&
    versionId !== 'latest'

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-4"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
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

      {/* Modpack Header - Show whenever we have a project ID */}
      {showModpackHeader && (
        <div className="mb-6">
          <ModpackHeader projectId={projectIdNum} />
        </div>
      )}

      {/* File Details Card - Show when we have both project and version ID */}
      {showFileDetails && (
        <div className="mb-6">
          <FileDetailsCard
            projectId={projectIdNum}
            versionId={versionIdNum}
            projectName={modpackName}
          />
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

          {/* NEW: Installation Mode Selection */}
          <ModpackMode
            mode={installMode}
            onModeChange={setInstallMode}
            disabled={installing}
          />

          {/* NEW: File Deletion Options - Show only when mode is selected */}
          {installMode && (
            <DeletionOptions
              selectedOptions={deletionOptions}
              onOptionsChange={setDeletionOptions}
              disabled={installing}
            />
          )}

          {/* NEW: Mini File Manager - Show only when mode is selected */}
          {installMode && (
            <MiniFileManager
              selectedFiles={selectedFiles}
              onFilesChange={setSelectedFiles}
              deletionOptions={deletionOptions}
              disabled={installing}
              onWorldFoldersChange={setWorldFolders}
              onWorldConfirmationChange={setWorldConfirmation}
              worldConfirmation={worldConfirmation}
            />
          )}

          {/* Install Button */}
          <div className="flex gap-3 pt-4 justify-end">
            <Button variant="outline" size="lg" asChild>
              <Link href={`/server/${serverId}/mods/curseforge`}>Cancel</Link>
            </Button>
            <Button
              onClick={handleInstallModpack}
              disabled={
                installing ||
                !installMode ||
                !validateWorldDeletion(
                  selectedFiles,
                  worldFolders,
                  worldConfirmation
                )
              }
              size="lg"
            >
              {installing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {installMode === 'update' ? 'Updating' : 'Installing'}{' '}
                  Modpack...
                </>
              ) : (
                `${installMode === 'update' ? 'Update' : 'Install'} Modpack`
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
