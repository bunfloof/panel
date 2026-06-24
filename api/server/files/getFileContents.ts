import http from '@/api/http'

export default (
  server: string,
  file: string,
  logActivity: boolean = true,
  vscode: boolean = false
): Promise<string> => {
  return new Promise((resolve, reject) => {
    http
      .get(`/api/client/servers/${server}/files/contents`, {
        params: { file, logActivity, ...(vscode ? { vscode: 1 } : {}) },
        transformResponse: (res) => res,
        responseType: 'text',
      })
      .then(({ data }) => resolve(data))
      .catch(reject)
  })
}
