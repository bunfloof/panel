import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface InstallModpackRequest {
  server_id: number
  nest_id: number
  egg_id: number
  dockerImage: string
  environment: Record<string, string>
  filesToDelete?: string[]
}

interface ServerLimits {
  memory: number
  swap: number
  disk: number
  io: number
  cpu: number
  threads: number | null
  oom_disabled: boolean
}

interface ServerAttributes {
  id: number
  external_id: string
  uuid: string
  identifier: string
  name: string
  description: string
  limits: ServerLimits
  feature_limits: {
    databases: number
    allocations: number
    backups: number
  }
  user: number
  node: number
  allocation: number
  nest: number
  egg: number
  container: {
    startup_command: string
    image: string
    installed: number
    environment: Record<string, string>
  }
  updated_at: string
  created_at: string
  [key: string]: any
}

interface InstallModpackResponse {
  success: boolean
  server: ServerAttributes
}

export default async function installModpack(
  token: string,
  request: InstallModpackRequest
): Promise<InstallModpackResponse> {
  try {
    const requestBody = {
      server_id: request.server_id,
      nest_id: request.nest_id,
      egg_id: request.egg_id,
      dockerImage: request.dockerImage,
      environment: request.environment,
      filesToDelete: request.filesToDelete,
    }

    const response = await axios.post(
      `${draegonConfig.apiBaseUrl}/api/v1/modpacks/install`,
      requestBody,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    )
    return response.data
  } catch (error: any) {
    // Re-throw with more specific error information
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error)
    }
    throw error
  }
}
