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
import { installJar, getTypes, getBuilds } from '@/api/v1/mcjars'
import type { ServerTypeKey } from '@/api/v1/mcjars'
import { mcjarsConfig } from '@/config/mcjars'
import { JarHeader } from './components/JarHeader'
import { DockerImageSelector } from './components/DockerImageSelector'
import { EnvironmentVariables } from './components/EnvironmentVariables'
import { JarMode } from './components/JarMode'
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

export default function InstallJarPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const serverId = params?.id as string
  const { data: user } = useUserStore()
  const { server } = useServerStore()

  // URL parameters
  const urlType = searchParams?.get('type') as ServerTypeKey | null
  const urlVersion = searchParams?.get('version')
  const urlBuildId = searchParams?.get('build_id')

  // Form state
  const [type] = useState<ServerTypeKey | null>(urlType || null)
  const [version] = useState(urlVersion || '')
  const [buildId] = useState(urlBuildId || '')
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
  const [jarName, setJarName] = useState<string>('')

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

  // Fetch jar name when type changes
  useEffect(() => {
    const fetchJarName = async () => {
      if (!type) {
        setJarName('')
        return
      }

      try {
        const typesData = await getTypes()
        let serverType: { name?: string } | null = null

        // Search through all categories to find the server type
        for (const category of Object.values(typesData.types)) {
          if (category[type]) {
            serverType = category[type]
            break
          }
        }

        setJarName(serverType?.name || type)
      } catch (error) {
        console.error('Failed to fetch jar name:', error)
        setJarName(type)
      }
    }

    fetchJarName()
  }, [type])

  // Fetch egg details when component loads
  useEffect(() => {
    if (!user?.token) return

    const fetchEggDetails = async () => {
      try {
        setLoadingEggDetails(true)
        const { nestId, eggId } = mcjarsConfig

        const eggDetailsRes = await getEggDetails(user.token!, nestId, eggId)
        setEggDetails(eggDetailsRes.attributes)

        // Set up environment variables with hard-coded values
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

                // If server is already on MCJars egg, prefill with current values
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

                // Hard-code the environment variables
                if (variable.attributes.env_variable === 'MINECRAFT_VERSION') {
                  value = 'nothing'
                }
                if (variable.attributes.env_variable === 'SERVER_JARFILE') {
                  value = 'server.jar'
                }
                if (variable.attributes.env_variable === 'BUILD_NUMBER') {
                  value = 'nothing'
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
        toast.error('Failed to load MCJars egg details')
      } finally {
        setLoadingEggDetails(false)
      }
    }

    fetchEggDetails()
  }, [user?.token, currentServer])

  // Auto-detect Java version when type and version are set
  useEffect(() => {
    const autoDetectJavaVersion = async () => {
      if (!type || !version || !eggDetails) return

      // Create unique key for this detection run
      const detectionKey = `${type}-${version}-${selectedDockerImage || 'none'}`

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
        console.log('Auto-detecting Java version for:', { type, version })

        const buildsData = await getBuilds(type)
        const versionData = buildsData.builds[version]

        if (versionData?.java) {
          const javaVersion = versionData.java
          console.log('Java version detected:', javaVersion)

          let targetJavaVersion = 'Java 8'

          // Map the Java version to the available docker images
          if (javaVersion >= 21) {
            targetJavaVersion = 'Java 21'
          } else if (javaVersion >= 17) {
            targetJavaVersion = 'Java 17'
          } else if (javaVersion >= 11) {
            targetJavaVersion = 'Java 11'
          }
          // else stay with Java 8

          console.log('Target Java version:', targetJavaVersion)

          // Find the corresponding docker image
          const dockerImages = eggDetails.docker_images
          let targetImage = dockerImages[targetJavaVersion]

          if (!targetImage) {
            // Try case-insensitive search
            const imageKey = Object.keys(dockerImages).find(
              (key) => key.toLowerCase() === targetJavaVersion.toLowerCase()
            )
            if (imageKey) {
              targetImage = dockerImages[imageKey]
            }
          }

          if (targetImage) {
            console.log('Auto-detection setting docker image to:', targetImage)
            setSelectedDockerImage(targetImage)
            toast.success(
              `Automatically selected ${targetJavaVersion} for ${type} ${version}`
            )
          }
        }
      } catch (error) {
        console.error('Failed to auto-detect Java version:', error)
      } finally {
        setAutoSettingDockerImage(false)
      }
    }

    autoDetectJavaVersion()
  }, [type, version, eggDetails, selectedDockerImage])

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
  }

  const handleInstallJar = async () => {
    if (!user?.token || !server?.internalId || !currentServer) return

    // Validation
    if (!type) {
      toast.error('Server type is required')
      return
    }

    if (!version) {
      toast.error('Minecraft version is required')
      return
    }

    if (!buildId) {
      toast.error('Build ID is required')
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
        nest_id: mcjarsConfig.nestId,
        egg_id: mcjarsConfig.eggId,
        build: type,
        version: version,
        build_id: parseInt(buildId),
        environment: envVars,
        filesToDelete: selectedFiles.length > 0 ? selectedFiles : undefined,
      }

      const response = await installJar(user.token, request)

      if (response.success) {
        toast.success('Jar installation started successfully!')
        router.push(`/server/${serverId}`)
      } else {
        setError('Failed to install jar. Please try again.')
      }
    } catch (error: unknown) {
      console.error('Failed to install jar:', error)
      const errorMessage =
        error instanceof Error ? error.message : 'Failed to install jar'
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

  const showJarHeader = type && jarName && version && buildId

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

        <h1 className="text-3xl font-bold mb-2">Install Jar</h1>
        <p className="text-muted-foreground">
          Configure and install a server jar on your server.
        </p>
      </div>

      {error && (
        <Alert className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Jar Header - Show when we have all required info */}
      {showJarHeader && (
        <div className="mb-6">
          <JarHeader
            type={type as ServerTypeKey}
            version={version}
            buildId={buildId}
            jarName={jarName}
          />
        </div>
      )}

      {loadingEggDetails ? (
        <div className="flex justify-center py-12">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">
              Loading jar configuration...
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
                selectedNestId={mcjarsConfig.nestId}
              />
              {autoSettingDockerImage && (
                <div className="absolute top-0 right-0 flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Auto-detecting...
                </div>
              )}
            </div>
          )}

          {/* Installation Mode Selection */}
          <JarMode
            mode={installMode}
            onModeChange={setInstallMode}
            disabled={installing}
          />

          {/* File Deletion Options - Show only when mode is selected */}
          {installMode && (
            <DeletionOptions
              selectedOptions={deletionOptions}
              onOptionsChange={setDeletionOptions}
              disabled={installing}
            />
          )}

          {/* Mini File Manager - Show only when mode is selected */}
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
              <Link href={`/server/${serverId}/jars`}>Cancel</Link>
            </Button>
            <Button
              onClick={handleInstallJar}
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
                  {installMode === 'update' ? 'Updating' : 'Installing'} Jar...
                </>
              ) : (
                `${installMode === 'update' ? 'Update' : 'Install'} Jar`
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
