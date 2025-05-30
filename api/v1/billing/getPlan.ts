import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface PlanResponse {
  product_name: string
  cpu: string
  disk: string
  memory: string
  swap: string
  regdate: string
  email: string
  paymentmethod: string
  recurringamount: string
  billingcycle: string
  nextduedate: string
  termination_date: string | null
  domainstatus: string
}

export default (token: string, external_id: string): Promise<PlanResponse> => {
  return axios
    .get(`${draegonConfig.apiBaseUrl}/api/v1/billing/getPlan`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      params: {
        external_id,
      },
      timeout: 20000,
    })
    .then(({ data }) => data)
}
