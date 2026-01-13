import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaBrowseResponse } from './types'

/**
 * Browse a snapshot's contents
 * @param serverUuid - Server UUID
 * @param snapshotId - Snapshot ID to browse
 * @param objectId - Optional object ID to browse a subdirectory
 * @param bearerToken - Auth token
 */
export const browseSnapshot = async (
  serverUuid: string,
  snapshotId: string,
  bearerToken: string,
  objectId?: string
): Promise<KopiaBrowseResponse> => {
  const url = objectId
    ? `${kopiaConfig.apiBaseUrl}/api/v1/browse/${serverUuid}/${snapshotId}?object_id=${objectId}`
    : `${kopiaConfig.apiBaseUrl}/api/v1/browse/${serverUuid}/${snapshotId}`

  const response = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      'Content-Type': 'application/json',
    },
  })

  return response.data
}


