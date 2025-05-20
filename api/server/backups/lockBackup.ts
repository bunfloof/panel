import http from '@/api/http'

export default (serverId: string, backupUuid: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    http
      .post(`/api/client/servers/${serverId}/backups/${backupUuid}/lock`)
      .then(() => resolve())
      .catch(reject)
  })
} 