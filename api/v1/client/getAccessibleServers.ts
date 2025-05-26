import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface ServerLimits {
  memory: number
  swap: number
  disk: number
  io: number
  cpu: number
  threads: number | null
  oom_disabled: boolean
}

interface DefaultAllocation {
  ip: string
  ip_alias: string | null
  port: number
}

interface ServerAttributes {
  server_owner: boolean
  external_id: string | null
  uuid: string
  name: string
  description: string
  limits: ServerLimits
  status: string | null
  is_suspended: boolean
  is_installing: boolean
  is_transferring: boolean
  default_allocation: DefaultAllocation
}

interface ServerObject {
  object: 'server'
  attributes: ServerAttributes
}

export default (token: string): Promise<{ data: ServerObject[] }> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/client/getaccessibleservers`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    })
    .then(({ data }) => data)
}
