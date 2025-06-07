import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DeleteSubdomainRequest {
  server_uuid: string
  name: string
  zone: string
  record_type: string
}

interface DeleteSubdomainResponse {
  success: boolean
  message: string
  subdomain: string
}

export default (
  token: string,
  request: DeleteSubdomainRequest
): Promise<DeleteSubdomainResponse> => {
  return axios
    .delete(`${draegonConfig.apiBaseUrl}/api/v1/subdomains/deletesubdomain`, {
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
