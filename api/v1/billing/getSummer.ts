import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface SummerResponse {
  'summer-code': boolean
  'never-show': boolean
}

export default (
  token: string,
  internal_id: number | string
): Promise<SummerResponse> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/billing/summer`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      params: {
        internal_id,
      },
      timeout: 20000,
    })
    .then(({ data }) => data)
    .catch((error) => {
      if (error.response?.data?.error) {
        throw new Error(error.response.data.error)
      }
      throw error
    })
}
