import http from '@/api/http'

/**
 * Initiates a server reinstallation.
 *
 * @param uuid The server's UUID
 */
export default async (uuid: string): Promise<void> => {
  try {
    await http.post(`/api/client/servers/${uuid}/settings/reinstall`)
  } catch (error) {
    throw error
  }
}
