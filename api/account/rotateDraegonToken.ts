import http from '@/api/http'

export interface RotateDraegonTokenResponse {
  message: string
  token: string
  modifiedAt: Date | null
}

export const rawDataToRotateDraegonTokenResponse = (
  data: any
): RotateDraegonTokenResponse => ({
  message: data.message,
  token: data.token,
  modifiedAt: data.modified_at ? new Date(data.modified_at) : null,
})

export default (): Promise<RotateDraegonTokenResponse> => {
  return new Promise((resolve, reject) => {
    http
      .post('/api/client/draegon')
      .then(({ data }) => resolve(rawDataToRotateDraegonTokenResponse(data)))
      .catch(reject)
  })
}
