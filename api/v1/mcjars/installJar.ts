import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface InstallJarRequest {
  server_id: number
  nest_id: number
  egg_id: number
  build: string
  version: string
  build_id: number
  filesToDelete?: string[]
  environment: Record<string, string>
}

interface InstallJarResponse {
  success: boolean
  message: string
}

export default async function installJar(
  token: string,
  request: InstallJarRequest
): Promise<InstallJarResponse> {
  try {
    const requestBody = {
      server_id: request.server_id,
      nest_id: request.nest_id,
      egg_id: request.egg_id,
      build: request.build,
      version: request.version,
      build_id: request.build_id,
      filesToDelete: request.filesToDelete,
      environment: request.environment,
    }

    const response = await axios.post(
      `${draegonConfig.apiBaseUrl}/api/v1/mcjars/install`,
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
