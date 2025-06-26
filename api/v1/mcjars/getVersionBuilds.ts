import axios from 'axios'
import { mcjarsConfig } from '@/config/mcjars'
import { VersionBuildsResponse, ServerTypeKey } from './types'

/**
 * Get all builds for a specific server type and version from MCJars
 *
 * @param type - The server type (e.g., 'PAPER', 'FORGE', 'PURPUR')
 * @param version - The Minecraft version (e.g., '1.21.6', '1.20.1')
 * @returns Promise<VersionBuildsResponse> - The builds data for the specific version
 */
export default async function getVersionBuilds(
  type: ServerTypeKey,
  version: string
): Promise<VersionBuildsResponse> {
  try {
    const response = await axios.get(
      `${mcjarsConfig.apiBaseUrl}/api/v2/builds/${type}/${version}`,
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
        throw new Error(`Builds for ${type} version ${version} not found`)
      }
      if (error.response?.status) {
        throw new Error(`MCJars API returned status ${error.response.status}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
