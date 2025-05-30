import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface ServerLimits {
  memory: number
  swap: number
  disk: number
  io: number
  cpu: number
  threads: number | null
  oom_disabled: boolean
}

interface ServerContainer {
  startup_command: string
  image: string
  installed: number
  environment: Record<string, string>
}

interface ServerAttributes {
  id: number
  external_id: string
  uuid: string
  identifier: string
  name: string
  description: string
  status: string | null
  suspended: boolean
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
  container: ServerContainer
  updated_at: string
  created_at: string
}

interface GetServerResponse {
  object: 'server'
  attributes: ServerAttributes
}

export default async function getServer(
  token: string,
  serverId: number
): Promise<GetServerResponse> {
  try {
    const response = await axios.get(
      `${draegonConfig.apiBaseUrl}/api/v1/application/servers/${serverId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        timeout: 10000,
      }
    )
    return response.data
  } catch (error: any) {
    if (error.response?.status === 404) {
      throw new Error('Server not found')
    }
    throw error
  }
}
