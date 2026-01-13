import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaRestoreResponse, KopiaRestoreRequest } from './types'

/**
 * Restore a backup
 */
export const restoreBackup = async (
  serverUuid: string,
  snapshotId: string,
  bearerToken: string,
  options?: KopiaRestoreRequest
): Promise<KopiaRestoreResponse> => {
  const response = await axios.post(
    `${kopiaConfig.apiBaseUrl}/api/v1/restore/${serverUuid}/${snapshotId}`,
    options || {},
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


