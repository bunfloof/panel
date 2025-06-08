import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface OpenTicketRequest {
  external_id: string
  subject: string
  message: string
}

interface OpenTicketResponse {
  success: boolean
  ticket_id: string
  ticket_number: string
  access_code: string
  message: string
}

interface OpenTicketError {
  error: string
}

export default (
  token: string,
  data: OpenTicketRequest
): Promise<OpenTicketResponse> => {
  return axios
    .post(`${draegonConfig.apiBaseUrl}/api/v1/billing/openticket`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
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
