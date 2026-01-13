import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaBackupResponse } from './types'

/**
 * Create a new backup for a server
 */
export const createBackup = async (
  serverUuid: string,
  bearerToken: string
): Promise<KopiaBackupResponse> => {
  const response = await axios.post(
    `${kopiaConfig.apiBaseUrl}/api/v1/backup/${serverUuid}`,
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


