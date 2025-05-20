import http from '@/api/http'

/**
 * Renames a server with the provided details.
 * 
 * @param uuid The server's UUID
 * @param name The new name for the server
 * @param description Optional new description for the server
 */
export default async (uuid: string, name: string, description?: string): Promise<void> => {
  try {
    await http.post(`/api/client/servers/${uuid}/settings/rename`, { name, description })
  } catch (error) {
    throw error
  }
} 