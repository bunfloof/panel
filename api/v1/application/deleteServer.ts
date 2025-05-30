import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DeleteServerRequest {
  server_id: number
  server_name: string
}

interface DeleteServerResponse {
  success: boolean
  message: string
}

export default (
  token: string,
  request: DeleteServerRequest
): Promise<DeleteServerResponse> => {
  return axios
    .delete(`${draegonConfig.apiBaseUrl}/api/v1/application/deleteserver`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      data: request,
      timeout: 20000,
    })
    .then(({ data }) => data)
    .catch((error) => {
      // Handle specific error response format from your backend
      if (error.response?.data?.error) {
        // Create a proper Error object with the backend error message
        const backendError = new Error(error.response.data.error)
        // Preserve the original response for additional error handling
        ;(backendError as any).response = error.response
        throw backendError
      }

      // Handle network errors or other axios errors
      throw error
    })
}
