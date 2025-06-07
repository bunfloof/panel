import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface UpdateSubdomainRequest {
  server_uuid: string
  old_record_type: 'A' | 'SRV' | 'CNAME'
  old_name: string
  old_zone: string
  name: string
  zone: string
  ip: string
  port: number
  record_type: 'A' | 'SRV' | 'CNAME'
}

interface UpdateSubdomainResponse {
  success: boolean
  message: string
  type: string
  old_subdomain: string
  new_subdomain: string
  result: {
    data: {
      new_serial: string
    }
    errors: any
    warnings: any
    status: number
    messages: any
    metadata: Record<string, any>
  }
}

export default (
  token: string,
  request: UpdateSubdomainRequest
): Promise<UpdateSubdomainResponse> => {
  return axios
    .put(
      `${draegonConfig.apiBaseUrl}/api/v1/subdomains/updatesubdomain`,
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
