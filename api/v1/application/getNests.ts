import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface NestAttributes {
  id: number
  uuid: string
  author: string
  name: string
  description: string
  created_at: string
  updated_at: string
}

interface NestObject {
  object: 'nest'
  attributes: NestAttributes
}

interface GetNestsResponse {
  object: 'list'
  data: NestObject[]
  meta: {
    pagination: {
      total: number
      count: number
      per_page: number
      current_page: number
      total_pages: number
      links: Record<string, unknown>
    }
  }
}

export default (token: string): Promise<GetNestsResponse> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/application/nests`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    })
    .then(({ data }) => data)
}
