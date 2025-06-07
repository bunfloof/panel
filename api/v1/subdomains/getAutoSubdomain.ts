import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface AutoSubdomainResponse {
  success: boolean
  message: string
  subdomain: string
  created: boolean
  type: string
  details: {
    id: number
    server_uuid: string
    selectedname: string
    selectedzone: string
    selectedrecordtype: string
    selectedproxystatus: string
    selectedttl: string
    selectedip: string
    selectedport: number
    created_at: string
    updated_at: string
    selectedcontent: string
  }
}

export default (
  token: string,
  server_uuid: string
): Promise<AutoSubdomainResponse> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/subdomains/auto`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      params: {
        server_uuid,
      },
      timeout: 20000,
    })
    .then(({ data }) => data)
}
