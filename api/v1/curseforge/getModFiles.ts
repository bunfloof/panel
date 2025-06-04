import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import type { ModFilesResponse, GetModFilesParams } from './types'

/**
 * Get all files of the specified mod
 * @param modId - The mod id the files belong to
 * @param params - Query parameters for filtering, sorting, and pagination
 */
export async function getModFiles(
  modId: number,
  params: GetModFilesParams = {}
): Promise<ModFilesResponse> {
  try {
    // Build query parameters, filtering out undefined values
    const queryParams: Record<string, any> = {}

    // Add parameters to query params
    if (params.gameVersion) queryParams.gameVersion = params.gameVersion
    if (params.modLoaderType !== undefined)
      queryParams.modLoaderType = params.modLoaderType
    if (params.gameVersionTypeId !== undefined)
      queryParams.gameVersionTypeId = params.gameVersionTypeId
    if (params.index !== undefined) queryParams.index = params.index
    if (params.pageSize !== undefined) queryParams.pageSize = params.pageSize

    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/mods/${modId}/files`,
      {
        headers: {
          Accept: 'application/json',
          'x-api-key': curseforgeConfig.apiKey,
        },
        params: queryParams,
        timeout: 20000,
      }
    )

    return response.data
  } catch (error) {
    // Handle axios errors with more context
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new Error(`Mod with ID ${modId} not found`)
      }
      if (error.response?.data?.message) {
        throw new Error(`CurseForge API error: ${error.response.data.message}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
