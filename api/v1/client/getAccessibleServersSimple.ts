import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface SimpleServerData {
  main_external_id: string
  is_main_suspended: boolean
  accessible_external_id: string[]
}

export default (token: string): Promise<{ data: SimpleServerData[] }> => {
  return axios
    .get(
      `${draegonConfig.apiBaseUrl}/api/v1/client/getaccessibleserverssimple`,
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
}
