import axios from 'axios'
import { borgConfig } from '@/config/borg'
import { BorgProgressResponse } from './types'

/**
 * Get the progress of current operations for a server
 */
export const getProgress = async (
  serverUuid: string,
  bearerToken: string
): Promise<BorgProgressResponse> => {
  const response = await axios.get(
    `${borgConfig.synBorgBaseUrl}/progress/${serverUuid}`,
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}
