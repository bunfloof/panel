import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface CreateOrUpdateBorgBackupScheduleRequest {
  cron_minute: string
  cron_hour: string
  cron_day_of_month: string
  cron_month: string
  cron_day_of_week: string
  is_active: string
  rotate_backups: string
}

interface CreateOrUpdateBorgBackupScheduleResponse {
  success: boolean
  message: string
  data: {
    server_uuid: string
    cron_minute: string
    cron_hour: string
    cron_day_of_month: string
    cron_month: string
    cron_day_of_week: string
    is_active: string
    rotate_backups: string
    next_run_at: string
  }
}

export default (
  token: string,
  server_uuid: string,
  data: CreateOrUpdateBorgBackupScheduleRequest
): Promise<CreateOrUpdateBorgBackupScheduleResponse> => {
  return axios
    .post(
      `${draegonConfig.apiBaseUrl}/api/v1/borgbackupschedules/${server_uuid}`,
      data,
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
