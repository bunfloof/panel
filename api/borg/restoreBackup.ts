import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgRestoreResponse } from './types'

/**
 * Restore a server from a specific backup
 */
export const restoreBackup = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string
): Promise<BorgRestoreResponse> => {
  const response = await axios.post(
    `${borgConfig.synBorgBaseUrl}/restore/${serverUuid}/${backupName}`,
    {},
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
