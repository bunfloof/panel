import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgBackupListResponse } from './types'

/**
 * List all backups for a specific server
 */
export const getBackups = async (
  serverUuid: string,
  bearerToken: string
): Promise<BorgBackupListResponse> => {
  const response = await axios.get(
    `${borgConfig.synBorgBaseUrl}/backups/${serverUuid}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
