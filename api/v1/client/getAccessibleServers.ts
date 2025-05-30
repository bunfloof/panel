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
  internal_id: number
  external_id: string | null
  identifier: string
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

export default (
  token: string,
  external_id?: string
): Promise<{ data: ServerObject[] }> => {
  const params: { external_id?: string } = {}

  if (external_id) {
    params.external_id = external_id
  }

  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/client/getaccessibleservers`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      params,
      timeout: 20000,
    })
    .then(({ data }) => data)
}
