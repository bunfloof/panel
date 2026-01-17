import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface UpdateStartupCommandRequest {
  server_id: number
  startup_command: string
}

interface UpdateStartupCommandResponse {
  success: boolean
  message: string
  startup_command: string
}

export default async function updateStartupCommand(
  token: string,
  request: UpdateStartupCommandRequest
): Promise<UpdateStartupCommandResponse> {
  try {
    const response = await axios.patch(
      `${draegonConfig.apiBaseUrl}/api/v1/application/startupcommand`,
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
