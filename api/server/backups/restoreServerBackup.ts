import http from '@/api/http'

export default (
  uuid: string,
  backup: string,
  truncate?: boolean
): Promise<void> => {
  return new Promise((resolve, reject) => {
    http
      .post(`/api/client/servers/${uuid}/backups/${backup}/restore`, {
        truncate,
      })
      .then(() => resolve())
      .catch(reject)
  })
} 