import http from '@/api/http'

export interface DraegonToken {
  token: string
  modifiedAt: Date | null
}

export const rawDataToDraegonToken = (data: any): DraegonToken => ({
  token: data.token,
  modifiedAt: data.modified_at ? new Date(data.modified_at) : null,
})

export default (): Promise<DraegonToken> => {
  return new Promise((resolve, reject) => {
    http
      .get('/api/client/draegon')
      .then(({ data }) => resolve(rawDataToDraegonToken(data)))
      .catch(reject)
  })
}
