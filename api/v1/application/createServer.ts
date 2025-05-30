import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface SubuserRequest {
  user_uuid: string
  permissions: string[]
  draegon_permissions: string[]
}

interface CreateServerRequest {
  external_id: string
  name: string
  memory: number // in MB
  disk: number // in MB
  nest: number // nest ID
  egg: number // egg ID
  dockerImage?: string
  environment?: Record<string, string>
  subusers?: SubuserRequest[]
}

interface ServerObject {
  // Add server properties as needed
  [key: string]: any
}

interface CreateServerResponse {
  success: boolean
  server: ServerObject
  external_id: string
}

export default (
  token: string,
  request: CreateServerRequest
): Promise<CreateServerResponse> => {
  return axios
    .post(
      `${draegonConfig.apiBaseUrl}/api/v1/application/createserver`,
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
