import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import { CategoriesResponse } from './types'

/**
 * Get all categories for a specific game
 *
 * @param gameId - The game ID (432 for Minecraft)
 * @returns Promise<CategoriesResponse> - The categories data
 */
export default async function getCategories(
  gameId: number = 432
): Promise<CategoriesResponse> {
  try {
    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/categories`,
      {
        headers: {
          Accept: 'application/json',
          'x-api-key': curseforgeConfig.apiKey,
        },
        params: {
          gameId,
        },
        timeout: 20000,
      }
    )

    return response.data
  } catch (error) {
    // Handle axios errors with more context
    if (axios.isAxiosError(error)) {
      if (error.response?.data?.message) {
        throw new Error(`CurseForge API error: ${error.response.data.message}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
