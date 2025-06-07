import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface CreateSubdomainRequest {
  server_uuid: string
  name: string
  zone: string
  ip: string
  port: number
  record_type?: 'A' | 'SRV' | 'CNAME' // Optional, falls back to port-based logic
}

interface CreateSubdomainResponse {
  success: boolean
  message: string
  type: string
  subdomain: string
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
  request: CreateSubdomainRequest
): Promise<CreateSubdomainResponse> => {
  return axios
    .post(
      `${draegonConfig.apiBaseUrl}/api/v1/subdomains/createsubdomain`,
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
}
