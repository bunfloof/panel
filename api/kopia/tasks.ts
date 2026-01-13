import axios from 'axios'
import { kopiaConfig } from '@/config/kopia'
import { KopiaTask, KopiaCancelTaskResponse } from './types'

/**
 * Get all tasks for a server
 */
export const getTasks = async (
  serverUuid: string,
  bearerToken: string
): Promise<KopiaTask[]> => {
  const response = await axios.get(
    `${kopiaConfig.apiBaseUrl}/api/v1/tasks/${serverUuid}`,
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
 * Get a specific task
 */
export const getTask = async (
  serverUuid: string,
  taskId: string,
  bearerToken: string
): Promise<KopiaTask> => {
  const response = await axios.get(
    `${kopiaConfig.apiBaseUrl}/api/v1/tasks/${serverUuid}/${taskId}`,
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
 * Cancel a running task
 */
export const cancelTask = async (
  serverUuid: string,
  taskId: string,
  bearerToken: string
): Promise<KopiaCancelTaskResponse> => {
  const response = await axios.post(
    `${kopiaConfig.apiBaseUrl}/api/v1/tasks/${serverUuid}/${taskId}/cancel`,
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


