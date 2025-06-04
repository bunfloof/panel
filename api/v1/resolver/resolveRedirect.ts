import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface ResolveRedirectResponse {
  originalUrl: string
  resolvedUrl: string
  redirectType: string
  statusCode: number
}

export default async function resolveRedirect(
  url: string
): Promise<ResolveRedirectResponse> {
  try {
    const response = await axios.get(
      `${draegonConfig.apiBaseUrl}/api/v1/resolver/resolve-redirect`,
      {
        params: {
          url: url,
        },
        headers: {
          Accept: 'application/json',
        },
        timeout: 10000,
      }
    )
    return response.data
  } catch (error: any) {
    if (error.response?.status === 404) {
      throw new Error('Unable to resolve redirect')
    }
    throw error
  }
}
