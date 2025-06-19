import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgResponse } from './types'

interface BorgBreakLockOperation {
  operation_type: 'break_lock'
}

export type BorgBreakLockResponse = BorgResponse<BorgBreakLockOperation>

/**
 * Break the lock on a borg repository (DANGEROUS OPERATION)
 */
export const breakRepositoryLock = async (
  serverUuid: string,
  bearerToken: string
): Promise<BorgBreakLockResponse> => {
  const response = await axios.post(
    `${borgConfig.synBorgBaseUrl}/repository/${serverUuid}/break-lock`,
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
