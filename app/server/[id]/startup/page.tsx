'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { toast } from 'sonner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import setSelectedDockerImage from '@/api/server/startup/setSelectedDockerImage'
import updateDockerImage from '@/api/v1/application/updateDockerImage'
import updateStartupCommand from '@/api/v1/application/updateStartupCommand'
import { getFileContents } from '@/api/server/files'
import saveFileContents from '@/api/server/files/saveFileContents'
import loadDirectory from '@/api/server/files/loadDirectory'
import VariableTable from './components/VariableTable'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useExtendedServerStore } from '@/stores/extendedServerStore'
import { RotateCcw, Terminal, FileCode, Loader2 } from 'lucide-react'
import MiniCodeEditor from './components/MiniCodeEditor'

export default function StartupPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const { extendedServer } = useExtendedServerStore()
  const serverId = server?.uuid as string
  const [loading, setLoading] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)
  const [startupLoading, setStartupLoading] = useState(false)
  const [pendingStartupCommand, setPendingStartupCommand] = useState<
    string | null
  >(null)
  const [scriptContent, setScriptContent] = useState<string | null>(null)
  const [scriptLoading, setScriptLoading] = useState(false)
  const [scriptSaving, setScriptSaving] = useState(false)
  const [showScriptEditor, setShowScriptEditor] = useState(false)
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const previousInvocationRef = useRef<string | null>(null)

  // Fetch startup data
  const { data, error, isLoading, mutate } = getServerStartup(serverId)

  // Handle Docker image change (normal)
  const handleDockerImageChange = async (value: string) => {
    try {
      setLoading(true)
      await setSelectedDockerImage(serverId, value)
      toast.success('Docker image updated successfully')
      mutate()
    } catch (error) {
      toast.error('Failed to update Docker image')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  // Handle Docker image change (admin override for locked images)
  const handleAdminDockerImageChange = async (value: string) => {
    if (!user?.token || !server?.internalId) return
    try {
      setAdminLoading(true)
      await updateDockerImage(user.token, {
        server_id: server.internalId as number,
        dockerImage: value,
      })
      toast.success('Docker image updated successfully')
      // Update the server store with the new docker image so the UI updates
      useServerStore.getState().setServer({
        ...server,
        dockerImage: value,
      })
      mutate()
    } catch (error) {
      toast.error('Failed to update Docker image')
      console.error(error)
    } finally {
      setAdminLoading(false)
    }
  }

  // Handle startup command change
  const handleStartupCommandChange = async (command: string) => {
    if (!user?.token || !server?.internalId) return
    try {
      setStartupLoading(true)
      setPendingStartupCommand(command)
      await updateStartupCommand(user.token, {
        server_id: server.internalId as number,
        startup_command: command,
      })
      toast.success('Startup command updated successfully')
      mutate()

      // If switching to bash start.sh, load the script editor
      if (command === 'bash start.sh') {
        await loadStartScript()
        setShowScriptEditor(true)
      } else {
        setShowScriptEditor(false)
        setScriptContent(null)
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update startup command')
      console.error(error)
      setPendingStartupCommand(null)
    } finally {
      setStartupLoading(false)
    }
  }

  // Load start.sh script content
  const loadStartScript = useCallback(async () => {
    try {
      setScriptLoading(true)
      // Check if start.sh exists
      const files = await loadDirectory(serverId, '/')
      const startShExists = files.some((f) => f.name === 'start.sh')

      if (startShExists) {
        const content = await getFileContents(serverId, '/start.sh')
        setScriptContent(content)
      } else {
        // Create default start.sh content
        const defaultContent = ``
        await saveFileContents(serverId, '/start.sh', defaultContent)
        setScriptContent(defaultContent)
        toast.success('Created start.sh file')
      }
    } catch (error) {
      toast.error('Failed to load start.sh')
      console.error(error)
    } finally {
      setScriptLoading(false)
    }
  }, [serverId])

  // Auto-save script content with debounce
  const handleScriptChange = useCallback(
    (newContent: string) => {
      setScriptContent(newContent)

      // Clear existing timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }

      // Set new timeout for auto-save
      saveTimeoutRef.current = setTimeout(async () => {
        try {
          setScriptSaving(true)
          await saveFileContents(serverId, '/start.sh', newContent)
        } catch (error) {
          toast.error('Failed to save start.sh')
          console.error(error)
        } finally {
          setScriptSaving(false)
        }
      }, 1000) // Save after 1 second of no typing
    },
    [serverId]
  )

  // Check if current startup command is bash start.sh and load editor
  useEffect(() => {
    if (data?.invocation && data.invocation.trim() === 'bash start.sh') {
      setShowScriptEditor(true)
      loadStartScript()
    }
  }, [data?.invocation, loadStartScript])

  // Clear pending startup command when invocation actually changes
  useEffect(() => {
    const currentInvocation = data?.invocation?.trim() ?? null
    if (
      pendingStartupCommand &&
      previousInvocationRef.current !== null &&
      currentInvocation !== previousInvocationRef.current
    ) {
      setPendingStartupCommand(null)
    }
    previousInvocationRef.current = currentInvocation
  }, [data?.invocation, pendingStartupCommand])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  if (isLoading) {
    return <StartupSkeleton />
  }

  if (error) {
    return (
      <div className="p-6 rounded-lg bg-destructive/10 border border-destructive/20">
        <h3 className="text-lg font-semibold mb-2 text-destructive">
          Failed to load startup information
        </h3>
        <p className="text-destructive/90">
          {error instanceof Error ? error.message : 'An unknown error occurred'}
        </p>
        <button
          onClick={() => mutate()}
          className="mt-4 px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-md transition-colors"
        >
          Retry
        </button>
      </div>
    )
  }

  const canEditDockerImage = data && Object.keys(data.dockerImages).length > 1

  // Get the current docker image from server store, fallback to first available image
  const currentDockerImage =
    server?.dockerImage || Object.values(data?.dockerImages || {})[0]

  const isCustomImage =
    data &&
    currentDockerImage &&
    !Object.values(data.dockerImages)
      .map((v) => v.toLowerCase())
      .includes(currentDockerImage.toLowerCase())

  return (
    <div className="container mx-auto p-4 space-y-8">
      <h1 className="text-3xl font-bold">Startup Settings</h1>

      {/* Startup Command Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">Startup Command</h2>
          {showScriptEditor && (
            <div className="flex items-center gap-2">
              {scriptSaving && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving...
                </span>
              )}
              {!scriptSaving && scriptContent !== null && (
                <span className="text-xs text-green-600">Auto-saved</span>
              )}
            </div>
          )}
        </div>

        {/* Show either the startup command preview, script editor, or shell access info */}
        {showScriptEditor ? (
          <div className="space-y-2">
            {scriptLoading ? (
              <div className="h-48 border rounded-lg flex items-center justify-center bg-muted/50">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : (
              <MiniCodeEditor
                content={scriptContent || ''}
                onChange={handleScriptChange}
                height="200px"
              />
            )}
          </div>
        ) : data?.invocation?.trim() === 'sh' ? (
          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <div className="flex items-start gap-3">
              <Terminal className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  SSH Access Enabled
                </p>
                <p className="text-sm text-amber-700 dark:text-amber-400">
                  Your server will start with direct shell access. Use the
                  console to run commands manually when the server starts.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <pre className="p-4 bg-muted/50 border rounded-lg overflow-x-auto font-mono text-sm whitespace-pre-wrap">
            {data?.invocation || 'No startup command available'}
          </pre>
        )}

        {/* Startup Command Options */}
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Change how your server starts:
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleStartupCommandChange('default')}
              disabled={
                startupLoading ||
                pendingStartupCommand === 'default' ||
                (data?.invocation?.trim() !== 'sh' &&
                  data?.invocation?.trim() !== 'bash start.sh')
              }
            >
              {startupLoading || pendingStartupCommand === 'default' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RotateCcw className="w-4 h-4 mr-2" />
              )}
              Default Startup Command
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleStartupCommandChange('sh')}
              disabled={
                startupLoading ||
                pendingStartupCommand === 'sh' ||
                data?.invocation?.trim() === 'sh'
              }
            >
              {startupLoading || pendingStartupCommand === 'sh' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Terminal className="w-4 h-4 mr-2" />
              )}
              Shell Access
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleStartupCommandChange('bash start.sh')}
              disabled={
                startupLoading ||
                pendingStartupCommand === 'bash start.sh' ||
                data?.invocation?.trim() === 'bash start.sh'
              }
            >
              {startupLoading || pendingStartupCommand === 'bash start.sh' ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <FileCode className="w-4 h-4 mr-2" />
              )}
              Custom Startup Command
            </Button>
          </div>
        </div>
      </div>

      {/* Docker Image Section */}
      <div className="space-y-2">
        <h2 className="text-xl font-medium">Docker Image</h2>
        {canEditDockerImage && !isCustomImage ? (
          <div className="space-y-2 max-w-md">
            <Select
              disabled={loading || !canEditDockerImage}
              defaultValue={currentDockerImage}
              onValueChange={handleDockerImageChange}
            >
              <SelectTrigger className="w-full bg-white">
                <SelectValue placeholder="Select Docker image" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(data.dockerImages).map(([key, value]) => (
                  <SelectItem key={value} value={value}>
                    {key}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Select a Docker image to use when running this server instance.
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-w-md">
            {isCustomImage ? (
              <>
                <div className="p-3 border rounded bg-muted/50">
                  {currentDockerImage || 'No image selected'}
                </div>

                <p className="text-xs text-muted-foreground">
                  This server&apos;s Docker image has been manually set.
                </p>
                {data && Object.keys(data.dockerImages).length > 0 && (
                  <>
                    <h2 className="text-lg font-medium">Change Docker Image</h2>
                    <Select
                      disabled={adminLoading}
                      onValueChange={handleAdminDockerImageChange}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select Docker image" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(data.dockerImages).map(
                          ([key, value]) => (
                            <SelectItem key={value} value={value}>
                              {key}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Select a Docker image to use when running this server
                      instance.
                    </p>
                  </>
                )}
              </>
            ) : (
              <div className="p-3 border rounded bg-muted/50">
                {currentDockerImage || 'No image selected'}
              </div>
            )}
          </div>
        )}
        {extendedServer?.nestId === 1 && (
          <div className="text-sm text-muted-foreground">
            <p>
              Please select the correct Java version for your server:
              <br />
              <span>
                Java 8 = Minecraft/Forge/Fabric version 1.16 and below
              </span>
              <br />
              <span>
                Java 11 = Minecraft/Paper/Vanilla version 1.16 and below
              </span>
              <br />
              <span>
                Java 17 = Minecraft/Vanilla/Forge/Fabric version 1.18 and above
              </span>
              <br />
              <span>
                Java 21 = Minecraft/Vanilla/Forge/Fabric version 1.20.5 and
                above
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Variables Section */}
      <div className="space-y-4">
        <h2 className="text-2xl font-medium">Variables</h2>
        {data?.variables && data.variables.length > 0 ? (
          <VariableTable
            variables={data.variables}
            serverId={serverId}
            onVariableUpdated={() => mutate()}
          />
        ) : (
          <p className="text-muted-foreground">
            No variables available for this server.
          </p>
        )}
      </div>
    </div>
  )
}

function StartupSkeleton() {
  return (
    <div className="container mx-auto p-4 space-y-8">
      <Skeleton className="h-10 w-64" />

      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-20 w-full" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-12 w-72" />
      </div>

      <div className="space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-64 w-full" />
      </div>
    </div>
  )
}
