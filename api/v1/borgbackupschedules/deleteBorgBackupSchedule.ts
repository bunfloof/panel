import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DeleteBorgBackupScheduleResponse {
  success: boolean
  message: string
}

export default (
  token: string,
  server_uuid: string
): Promise<DeleteBorgBackupScheduleResponse> => {
  return axios
    .delete(
      `${draegonConfig.apiBaseUrl}/api/v1/borgbackupschedules/${server_uuid}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    )
    .then(({ data }) => data)
    .catch((error) => {
      if (error.response?.data?.error) {
        const backendError = new Error(error.response.data.error)
        ;(backendError as any).response = error.response
        throw backendError
      }
      throw error
    })
}
