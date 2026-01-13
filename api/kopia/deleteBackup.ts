import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaDeleteResponse, KopiaBulkDeleteResponse } from './types'

/**
 * Delete a specific backup
 */
export const deleteBackup = async (
  serverUuid: string,
  snapshotId: string,
  bearerToken: string
): Promise<KopiaDeleteResponse> => {
  const response = await axios.delete(
    `${kopiaConfig.apiBaseUrl}/api/v1/backup/${serverUuid}/${snapshotId}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}

/**
 * Bulk delete backups
 */
export const bulkDeleteBackups = async (
  serverUuid: string,
  snapshotIds: string[],
  bearerToken: string
): Promise<KopiaBulkDeleteResponse> => {
  const response = await axios.post(
    `${kopiaConfig.apiBaseUrl}/api/v1/backups/${serverUuid}/delete`,
    { snapshot_ids: snapshotIds },
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


