import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaPolicy, KopiaPolicyUpdateRequest } from './types'

/**
 * Get backup policy for a server
 */
export const getPolicy = async (
  serverUuid: string,
  bearerToken: string
): Promise<KopiaPolicy> => {
  const response = await axios.get(
    `${kopiaConfig.apiBaseUrl}/api/v1/policy/${serverUuid}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}

/**
 * Update backup policy for a server
 */
export const updatePolicy = async (
  serverUuid: string,
  policy: KopiaPolicyUpdateRequest,
  bearerToken: string
): Promise<KopiaPolicy> => {
  const response = await axios.put(
    `${kopiaConfig.apiBaseUrl}/api/v1/policy/${serverUuid}`,
    policy,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


