import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DismissSummerResponse {
  'never-show': boolean
}

export default (
  token: string,
  internal_id: number | string
): Promise<DismissSummerResponse> => {
  return axios
    .post(
      `${draegonConfig.apiBaseUrl}/api/v1/billing/summer`,
      { internal_id },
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
        throw new Error(error.response.data.error)
      }
      throw error
    })
}
