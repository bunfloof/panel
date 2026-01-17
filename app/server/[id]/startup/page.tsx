'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import setSelectedDockerImage from '@/api/server/startup/setSelectedDockerImage'
import updateDockerImage from '@/api/v1/application/updateDockerImage'
import VariableTable from './components/VariableTable'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'

export default function StartupPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const serverId = server?.uuid as string
  const [loading, setLoading] = useState(false)
  const [adminLoading, setAdminLoading] = useState(false)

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
      <div className="space-y-2">
        <h2 className="text-xl font-medium">Startup Command</h2>
        <pre className="p-4 bg-muted/50 border rounded-lg overflow-x-auto font-mono text-sm whitespace-pre-wrap">
          {data?.invocation || 'No startup command available'}
        </pre>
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
              <SelectTrigger className="w-full">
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
        <div className="text-sm text-muted-foreground">
          <p>
            Please select the correct Java version for your server:
            <br />
            <span>Java 8 = Minecraft/Forge/Fabric version 1.16 and below</span>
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
              Java 21 = Minecraft/Vanilla/Forge/Fabric version 1.20.5 and above
            </span>
          </p>
        </div>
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
