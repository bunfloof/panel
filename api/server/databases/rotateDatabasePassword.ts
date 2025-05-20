import http from '@/api/http'
import { ServerDatabase, rawDataToServerDatabase } from './types'

export default async function rotateDatabasePassword(
  uuid: string,
  database: string
): Promise<ServerDatabase> {
  try {
    const response = await http.post(
      `/api/client/servers/${uuid}/databases/${database}/rotate-password`
    )
    return rawDataToServerDatabase(response.data.attributes)
  } catch (error) {
    throw error
  }
}
