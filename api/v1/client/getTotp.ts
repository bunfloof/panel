import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

export default (token: string): Promise<{ use_totp: number }> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/client/gettotp`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    })
    .then(({ data }) => ({ use_totp: data.use_totp }))
}
