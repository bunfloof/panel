import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgBackupResponse } from './types'

/**
 * Create a backup for a server
 */
export const createBackup = async (
  serverUuid: string,
  bearerToken: string
): Promise<BorgBackupResponse> => {
  const response = await axios.post(
    `${borgConfig.synBorgBaseUrl}/backup/${serverUuid}`,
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
