import axios from 'axios'
import { mcjarsConfig } from '@/config/mcjars'
import { TypesResponse } from './types'

/**
 * Get all available server types from MCJars
 *
 * @returns Promise<TypesResponse> - The server types data organized by category
 */
export default async function getTypes(): Promise<TypesResponse> {
  try {
    const response = await axios.get(
      `${mcjarsConfig.apiBaseUrl}/api/v2/types`,
      {
        headers: {
          Accept: 'application/json',
        },
        timeout: 20000,
      }
    )

    return response.data
  } catch (error) {
    // Handle axios errors with more context
    if (axios.isAxiosError(error)) {
      if (error.response?.data?.message) {
        throw new Error(`MCJars API error: ${error.response.data.message}`)
      }
      if (error.response?.status) {
        throw new Error(`MCJars API returned status ${error.response.status}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
