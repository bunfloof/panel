import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgDeleteResponse } from './types'

/**
 * Delete a specific backup
 */
export const deleteBackup = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string
): Promise<BorgDeleteResponse> => {
  const response = await axios.delete(
    `${borgConfig.synBorgBaseUrl}/backup/${serverUuid}/${backupName}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
