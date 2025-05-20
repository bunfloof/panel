import http from '@/api/http'
import { ServerDatabase, rawDataToServerDatabase } from './types'

export default async function createServerDatabase(
  uuid: string,
  data: { connectionsFrom: string; databaseName: string }
): Promise<ServerDatabase> {
  try {
    const response = await http.post(
      `/api/client/servers/${uuid}/databases`,
      {
        database: data.databaseName,
        remote: data.connectionsFrom,
      },
      {
        params: { include: 'password' },
      }
    )

    return rawDataToServerDatabase(response.data.attributes)
  } catch (error) {
    throw error
  }
}
