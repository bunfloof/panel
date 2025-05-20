import http from '@/api/http'
import { ServerDatabase, rawDataToServerDatabase } from './types'

export default async function getServerDatabases(
  uuid: string,
  includePassword = true
): Promise<ServerDatabase[]> {
  try {
    const response = await http.get(`/api/client/servers/${uuid}/databases`, {
      params: includePassword ? { include: 'password' } : undefined,
    })

    return (response.data.data || []).map((item: any) =>
      rawDataToServerDatabase(item.attributes)
    )
  } catch (error) {
    throw error
  }
}
