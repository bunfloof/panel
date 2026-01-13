import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaPinResponse } from './types'

/**
 * Pin a snapshot to prevent deletion
 */
export const pinBackup = async (
  serverUuid: string,
  snapshotId: string,
  bearerToken: string
): Promise<KopiaPinResponse> => {
  const response = await axios.post(
    `${kopiaConfig.apiBaseUrl}/api/v1/pin/${serverUuid}/${snapshotId}`,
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

/**
 * Unpin a snapshot
 */
export const unpinBackup = async (
  serverUuid: string,
  snapshotId: string,
  bearerToken: string
): Promise<KopiaPinResponse> => {
  const response = await axios.delete(
    `${kopiaConfig.apiBaseUrl}/api/v1/pin/${serverUuid}/${snapshotId}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}


