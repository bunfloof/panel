import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import { MinecraftVersionsResponse } from './types'

/**
 * Get all Minecraft game versions from CurseForge API
 *
 * @returns Promise<MinecraftVersionsResponse> - The available Minecraft versions
 */
export default async function getMinecraftVersions(): Promise<MinecraftVersionsResponse> {
  try {
    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/games/432/versions`,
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
      if (error.response?.data?.message) {
        throw new Error(`CurseForge API error: ${error.response.data.message}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
