import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgResponse } from './types'

interface SelectiveRestoreOptions {
  paths: string[]
  overwrite_existing?: boolean
}

interface SelectiveRestoreData {
  operation_type: 'selective_restore'
  paths_count: number
  paths: string[]
}

export type SelectiveRestoreResponse = BorgResponse<SelectiveRestoreData>

/**
 * Selectively restore specific files/directories from a backup
 */
export const selectiveRestore = async (
  serverUuid: string,
  backupName: string,
  options: SelectiveRestoreOptions,
  bearerToken: string
): Promise<SelectiveRestoreResponse> => {
  const url = `${borgConfig.synBorgBaseUrl}/restore/${serverUuid}/${backupName}/selective`

  const response = await axios.post(
    url,
    {
      paths: options.paths,
      overwrite_existing: options.overwrite_existing || false,
    },
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
