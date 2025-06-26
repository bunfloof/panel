import axios from 'axios'
import { mcjarsConfig } from '@/config/mcjars'
import { BuildsResponse, ServerTypeKey } from './types'

/**
 * Get all builds for a specific server type from MCJars
 *
 * @param type - The server type (e.g., 'PAPER', 'FORGE', 'PURPUR')
 * @returns Promise<BuildsResponse> - The builds data organized by Minecraft version
 */
export default async function getBuilds(
  type: ServerTypeKey
): Promise<BuildsResponse> {
  try {
    const response = await axios.get(
      `${mcjarsConfig.apiBaseUrl}/api/v2/builds/${type}`,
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
      if (error.response?.status === 404) {
        throw new Error(`Server type '${type}' not found`)
      }
      if (error.response?.status) {
        throw new Error(`MCJars API returned status ${error.response.status}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
