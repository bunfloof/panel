import axios from 'axios'
import { curseforgeConfig } from '@/config/curseforge'
import { SearchModsParams, SearchModsResponse } from './types'

/**
 * Search for mods on CurseForge based on provided parameters
 *
 * @param params - Search parameters including gameId (required) and optional filters
 * @returns Promise<SearchModsResponse> - The search results with mods data and pagination
 */
export default async function searchMods(
  params: SearchModsParams
): Promise<SearchModsResponse> {
  try {
    // Build query parameters, filtering out undefined values
    const queryParams: Record<string, any> = {}

    // Required parameter
    queryParams.gameId = params.gameId

    // Optional parameters - only add if they have values
    if (params.classId !== undefined) queryParams.classId = params.classId
    if (params.categoryId !== undefined)
      queryParams.categoryId = params.categoryId
    if (params.categoryIds) {
      // Parse array format: "[1,2,3]" -> [1,2,3]
      if (typeof params.categoryIds === 'string') {
        const cleaned = params.categoryIds.replace(/[\[\]]/g, '')
        queryParams.categoryIds = cleaned
          .split(',')
          .map((id) => parseInt(id.trim()))
      } else {
        queryParams.categoryIds = params.categoryIds
      }
    }
    if (params.gameVersion) queryParams.gameVersion = params.gameVersion
    if (params.gameVersions) {
      // Parse array format: "[\"1.19.1\",\"1.19.2\"]" -> ["1.19.1","1.19.2"]
      if (typeof params.gameVersions === 'string') {
        const cleaned = params.gameVersions.replace(/[\[\]"]/g, '')
        queryParams.gameVersions = cleaned.split(',').map((v) => v.trim())
      } else {
        queryParams.gameVersions = params.gameVersions
      }
    }
    if (params.searchFilter) queryParams.searchFilter = params.searchFilter
    if (params.sortField !== undefined) queryParams.sortField = params.sortField
    if (params.sortOrder) queryParams.sortOrder = params.sortOrder
    if (params.modLoaderType !== undefined)
      queryParams.modLoaderType = params.modLoaderType
    if (params.modLoaderTypes) {
      // Parse array format: "[1,4,5]" -> [1,4,5]
      if (typeof params.modLoaderTypes === 'string') {
        const cleaned = params.modLoaderTypes.replace(/[\[\]]/g, '')
        queryParams.modLoaderTypes = cleaned
          .split(',')
          .map((id) => parseInt(id.trim()))
      } else {
        queryParams.modLoaderTypes = params.modLoaderTypes
      }
    }
    if (params.gameVersionTypeId !== undefined)
      queryParams.gameVersionTypeId = params.gameVersionTypeId
    if (params.authorId !== undefined) queryParams.authorId = params.authorId
    if (params.primaryAuthorId !== undefined)
      queryParams.primaryAuthorId = params.primaryAuthorId
    if (params.slug) queryParams.slug = params.slug
    if (params.index !== undefined) queryParams.index = params.index
    if (params.pageSize !== undefined) queryParams.pageSize = params.pageSize

    const response = await axios.get(
      `${curseforgeConfig.apiBaseUrl}/v1/mods/search`,
      {
        headers: {
          Accept: 'application/json',
          'x-api-key': curseforgeConfig.apiKey,
        },
        params: queryParams,
        timeout: 20000,
        // Important: This tells axios to serialize arrays properly for the API
        paramsSerializer: {
          indexes: null, // This creates param[]=1&param[]=2 format which CurseForge expects
        },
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
