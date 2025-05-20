import http from '@/api/http'

export const deleteSubuser = async (
  serverUuid: string,
  userId: string
): Promise<void> => {
  try {
    await http.delete(`/api/client/servers/${serverUuid}/users/${userId}`)
  } catch (error) {
    console.error('Failed to delete subuser:', error)
    throw error
  }
}

export default deleteSubuser
