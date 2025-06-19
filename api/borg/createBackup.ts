import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgBackupResponse } from './types'

/**
 * Create a backup for a server
 */
export const createBackup = async (
  serverUuid: string,
  bearerToken: string,
  customName?: string
): Promise<BorgBackupResponse> => {
  const requestBody: { custom_name?: string } = {}

  if (customName && customName.trim()) {
    requestBody.custom_name = customName.trim()
  }

  const response = await axios.post(
    `${borgConfig.synBorgBaseUrl}/backup/${serverUuid}`,
    requestBody,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
