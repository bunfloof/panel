import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import { ModDetailsResponse } from './types'

/**
 * Get detailed information about a specific mod
 *
 * @param projectId - The mod project ID
 * @returns Promise<ModDetailsResponse> - The mod details
 */
export default async function getMod(
  projectId: number
): Promise<ModDetailsResponse> {
  try {
    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/mods/${projectId}`,
      {
        headers: {
          Accept: 'application/json',
          'x-api-key': curseforgeConfig.apiKey,
        },
        timeout: 20000,
      }
    )

    return response.data
  } catch (error) {
    // Handle axios errors with more context
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new Error(`Mod with ID ${projectId} not found`)
      }
      if (error.response?.data?.message) {
        throw new Error(`CurseForge API error: ${error.response.data.message}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
