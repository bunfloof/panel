import axios from 'axios'
import { draegonConfig } from '@/config/draegon'
import { FileHashResponse } from './types'

/**
 * Get file hash for a specific file from a server using Draegon API
 *
 * @param token - The bearer token for authentication
 * @param server_uuid - The UUID of the server
 * @param file_path - The path to the file (e.g., 'server.jar')
 * @returns Promise<FileHashResponse> - The file hash data including SHA256 hash and file size
 */
export default async function getFileHash(
  token: string,
  server_uuid: string,
  file_path: string
): Promise<FileHashResponse> {
  try {
    const response = await axios.get(
      `${draegonConfig.apiBaseUrl}/api/v1/getfilehash`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        params: {
          server_uuid,
          file_path,
        },
        timeout: 20000,
      }
    )

    return response.data
  } catch (error) {
    // Handle axios errors with more context
    if (axios.isAxiosError(error)) {
      if (error.response?.data?.message) {
        throw new Error(`Draegon API error: ${error.response.data.message}`)
      }
      if (error.response?.status === 404) {
        throw new Error(
          `File '${file_path}' not found on server ${server_uuid}`
        )
      }
      if (error.response?.status === 403) {
        throw new Error('Insufficient permissions to access file hash')
      }
      if (error.response?.status) {
        throw new Error(`Draegon API returned status ${error.response.status}`)
      }
    }

    // Re-throw the original error if we can't handle it specifically
    throw error
  }
}
