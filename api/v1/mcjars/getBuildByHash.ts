import axios from 'axios'
import { mcjarsConfig } from '@/config/mcjars'
import { BuildByHashResponse } from './types'

/**
 * Get a specific build by its SHA256 hash from MCJars
 *
 * @param hash - The SHA256 hash of the build
 * @returns Promise<BuildByHashResponse> - The build data with latest and version information
 */
export default async function getBuildByHash(
  hash: string
): Promise<BuildByHashResponse> {
  try {
    const response = await axios.get(
      `${mcjarsConfig.apiBaseUrl}/api/v1/build/${hash}`,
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
        throw new Error(`Build with hash '${hash}' not found`)
      }
      if (error.response?.status) {
        throw new Error(`MCJars API returned status ${error.response.status}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
