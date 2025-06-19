import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgLockResponse } from './types'

/**
 * Lock a specific backup
 */
export const lockBackup = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string
): Promise<BorgLockResponse> => {
  const response = await axios.post(
    `${borgConfig.synBorgBaseUrl}/backup/${serverUuid}/${backupName}/lock`,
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
