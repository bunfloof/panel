import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface ImportCurseforgeModpackRequest {
  server_id: number
  profile_code: string
}

interface ImportCurseforgeModpackResponse {
  success: boolean
  message: string
}

export default async function importCurseforgeModpack(
  token: string,
  request: ImportCurseforgeModpackRequest
): Promise<ImportCurseforgeModpackResponse> {
  try {
    const response = await axios.patch(
      `${draegonConfig.apiBaseUrl}/api/v1/application/startupcommand/cfpc`,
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
