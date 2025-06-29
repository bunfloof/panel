'use client'

import { useState } from 'react'
import { useUserStore } from '@/stores/userStore'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { RefreshCw } from 'lucide-react'
import getAccessibleServersSimple from '@/api/v1/client/getAccessibleServersSimple'
import ProjectRow from './components/ProjectRow'
import useSWR from 'swr'

interface SimpleServerData {
  main_external_id: string
  is_main_suspended: boolean
  accessible_external_id: string[]
}

// Fetcher function for SWR
const projectsFetcher = async (url: string, token: string) => {
  const response = await getAccessibleServersSimple(token)

  // Convert the simplified response to our project format
  const projectsArray = response.data.map((serverData: SimpleServerData) => ({
    external_id: serverData.main_external_id,
    serverCount: serverData.accessible_external_id.length,
    is_main_suspended: serverData.is_main_suspended,
    is_main_inaccessible: !serverData.accessible_external_id.includes(
      serverData.main_external_id
    ),
  }))

  // Sort projects by external_id numerically
  projectsArray.sort(
    (a, b) => parseInt(a.external_id) - parseInt(b.external_id)
  )

  return projectsArray
}

export default function ProjectsPage() {
  const [refreshing, setRefreshing] = useState(false)
  const { data: user } = useUserStore()

  // Use SWR to fetch projects
  const {
    data: projects,
    error: projectsError,
    isLoading,
    isValidating,
    mutate,
  } = useSWR(
    user?.token ? ['projects', user.token] : null,
    ([url, token]) => projectsFetcher(url, token),
    {
      revalidateOnFocus: false,
      refreshInterval: 0,
      errorRetryCount: 3,
      errorRetryInterval: 1000,
      keepPreviousData: true,
    }
  )

  // Refresh handler using SWR mutate
  const refreshProjects = async () => {
    if (refreshing) return

    setRefreshing(true)
    try {
      await mutate()
    } catch (error) {
      console.error('Error refreshing projects:', error)
    } finally {
      setRefreshing(false)
    }
  }

  // Determine loading state
  const hasError = projectsError && !projects
  const showLoading = isLoading && !projects

  if (showLoading) {
    return (
      <div className="container mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Projects</h1>
        </div>
        <div className="flex justify-center items-center h-64">
          <Spinner size="lg" />
        </div>
      </div>
    )
  }

  if (hasError) {
    return (
      <div className="container mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Projects</h1>
        </div>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground mb-4">
            Failed to load projects. Please try again.
          </p>
          <Button
            variant="outline"
            onClick={() => mutate()}
            className="flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const projectsList = projects || []

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Projects</h1>
            <p className="text-muted-foreground mt-2">
              {projectsList.length} project
              {projectsList.length !== 1 ? 's' : ''} available
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={refreshProjects}
            disabled={refreshing || !projects}
            className="flex items-center gap-1"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                refreshing || isValidating ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {projectsList.length === 0 ? (
        <div className="text-center text-muted-foreground py-8">
          <p>No projects found.</p>
          <p className="text-sm mt-2">
            Projects are servers with external IDs assigned.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {projectsList.map((project, index) => (
            <ProjectRow
              key={project.external_id}
              project={project}
              className={index > 0 ? 'mt-2' : ''}
            />
          ))}
        </div>
      )}
    </div>
  )
}
