import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaBackupsResponse } from './types'

/**
 * List all backups for a specific server
 */
export const getBackups = async (
  serverUuid: string,
  bearerToken: string
): Promise<KopiaBackupsResponse> => {
  const response = await axios.get(
    `${kopiaConfig.apiBaseUrl}/api/v1/backups/${serverUuid}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


