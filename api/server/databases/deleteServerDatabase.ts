import http from '@/api/http'

export default async function deleteServerDatabase(
  uuid: string,
  database: string
): Promise<void> {
  try {
    await http.delete(`/api/client/servers/${uuid}/databases/${database}`)
  } catch (error) {
    throw error
  }
}
