import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgBrowseResponse } from './types'

/**
 * Browse the contents of a backup
 */
export const browseBackup = async (
  serverUuid: string,
  backupName: string,
  path: string = '',
  bearerToken: string
): Promise<BorgBrowseResponse> => {
  const url = path
    ? `${borgConfig.synBorgBaseUrl}/browse/${serverUuid}/${backupName}/${path}`
    : `${borgConfig.synBorgBaseUrl}/browse/${serverUuid}/${backupName}`

  const response = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      'Content-Type': 'application/json',
    },
  })

  return response.data
}
