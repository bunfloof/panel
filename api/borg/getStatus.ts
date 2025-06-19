import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgStatusResponse } from './types'

/**
 * Get the backup status for a specific server
 */
export const getStatus = async (
  serverUuid: string,
  bearerToken: string
): Promise<BorgStatusResponse> => {
  const response = await axios.get(
    `${borgConfig.synBorgBaseUrl}/backups/${serverUuid}/status`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
