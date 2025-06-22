import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface BorgBackupScheduleResponse {
  success: boolean
  data: {
    server_uuid: string
    cron_minute: string
    cron_hour: string
    cron_day_of_month: string
    cron_month: string
    cron_day_of_week: string
    is_active: boolean
    rotate_backups: boolean
    last_run_at: string | null
    next_run_at: string | null
    created_at: string
    updated_at: string
  }
}

export default (
  token: string,
  server_uuid: string
): Promise<BorgBackupScheduleResponse> => {
  return axios
    .get(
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
