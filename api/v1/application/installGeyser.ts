import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface InstallGeyserRequest {
  server_id: number
  server_software: string
  port: number
  floodgate: string
}

interface InstallGeyserResponse {
  success: boolean
  message: string
}

export default async function installGeyser(
  token: string,
  request: InstallGeyserRequest
): Promise<InstallGeyserResponse> {
  try {
    const response = await axios.patch(
      `${draegonConfig.apiBaseUrl}/api/v1/application/startupcommand/geyser`,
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
