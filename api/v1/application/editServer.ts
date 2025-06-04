import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface EditServerRequest {
  server_id: number
  name?: string
  memory?: number // in MB
  disk?: number // in MB
  nest_id?: number
  egg_id?: number
  dockerImage?: string
  environment?: Record<string, string>
  reinstall?: boolean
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

interface EditServerResponse {
  success: boolean
  server: ServerAttributes
}

export default async function editServer(
  token: string,
  request: EditServerRequest
): Promise<EditServerResponse> {
  try {
    const response = await axios.patch(
      `${draegonConfig.apiBaseUrl}/api/v1/application/editserver`,
      request,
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
