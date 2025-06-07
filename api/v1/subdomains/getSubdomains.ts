import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface SubdomainObject {
  id: number
  server_uuid: string
  selectedname: string
  selectedzone: string
  selectedrecordtype: string
  selectedproxystatus: string
  selectedttl: string
  selectedip: string
  selectedcontent: string
  selectedport: number
  created_at: string
  updated_at: string
}

interface GetSubdomainsResponse {
  success: boolean
  count: number
  subdomains: SubdomainObject[]
}

export default (
  token: string,
  server_uuid: string
): Promise<GetSubdomainsResponse> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/subdomains`, {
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
