import axios from 'axios'
import { Allocation } from '@/api/server/getServer'
import { draegonConfig } from '@/config/draegon'

interface CreateCustomAllocationParams {
  token: string
  serverUuid: string
  ip: string
  port: number
}

interface CreateCustomAllocationResponse {
  success: boolean
  message: string
  allocation: {
    ip: string
    port: number
  }
}

export default async ({
  token,
  serverUuid,
  ip,
  port,
}: CreateCustomAllocationParams): Promise<Allocation> => {
  const { data } = await axios.post<CreateCustomAllocationResponse>(
    `${draegonConfig.apiBaseUrl}/api/v1/allocations/create`,
    {
      server_uuid: serverUuid,
      ip,
      port,
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    }
  )

  // Transform the response to match Allocation interface
  return {
    id: Date.now(), // Temporary ID, will be replaced by server response
    ip: data.allocation.ip,
    port: data.allocation.port,
    alias: null,
    notes: null,
    isDefault: false,
  }
}



