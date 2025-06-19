import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgLockResponse } from './types'

/**
 * Unlock a specific backup
 */
export const unlockBackup = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string
): Promise<BorgLockResponse> => {
  const response = await axios.delete(
    `${borgConfig.synBorgBaseUrl}/backup/${serverUuid}/${backupName}/lock`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
