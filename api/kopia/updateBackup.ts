import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaUpdateResponse } from './types'

/**
 * Update a backup's description
 */
export const updateBackup = async (
  serverUuid: string,
  snapshotId: string,
  description: string,
  bearerToken: string
): Promise<KopiaUpdateResponse> => {
  const response = await axios.put(
    `${kopiaConfig.apiBaseUrl}/api/v1/backup/${serverUuid}/${snapshotId}`,
    { description },
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


