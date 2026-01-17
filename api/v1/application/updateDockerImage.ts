import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface UpdateDockerImageRequest {
  server_id: number
  dockerImage: string
}

interface UpdateDockerImageResponse {
  success: boolean
  message: string
  dockerImage: string
}

export default async function updateDockerImage(
  token: string,
  request: UpdateDockerImageRequest
): Promise<UpdateDockerImageResponse> {
  try {
    const response = await axios.patch(
      `${draegonConfig.apiBaseUrl}/api/v1/application/dockerimage`,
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
