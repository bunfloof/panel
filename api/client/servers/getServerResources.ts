import axios from 'axios'

interface ServerResourcesResponse {
  object: 'stats'
  attributes: {
    current_state: 'running' | 'starting' | 'offline' | null
    is_suspended: boolean
    resources: {
      memory_bytes: number
      cpu_absolute: number
      disk_bytes: number
      network_rx_bytes: number
      network_tx_bytes: number
      uptime: number
    }
  }
}

export default async function getServerResources(
  serverUuid: string
): Promise<ServerResourcesResponse> {
  try {
    const response = await axios.get(
      `/api/client/servers/${serverUuid}/resources`,
      {
        headers: {
          Accept: 'application/json',
        },
        timeout: 10000,
      }
    )
    return response.data
  } catch (error) {
    throw error
  }
}
