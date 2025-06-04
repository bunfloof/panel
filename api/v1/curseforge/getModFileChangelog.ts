import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import type { ModFileChangelogResponse } from './types'

/**
 * Get the changelog for a specific mod file
 * @param modId - The mod id the file belongs to
 * @param fileId - The file id
 */
export async function getModFileChangelog(
  modId: number,
  fileId: number
): Promise<ModFileChangelogResponse> {
  try {
    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/mods/${modId}/files/${fileId}/changelog`,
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
        throw new Error(
          `Changelog not found for file ${fileId} in mod ${modId}`
        )
      }
      if (error.response?.data?.message) {
        throw new Error(`CurseForge API error: ${error.response.data.message}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
