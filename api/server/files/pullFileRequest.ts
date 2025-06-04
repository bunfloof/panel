import http from '@/api/http'

export interface PullFileRequestData {
  url: string
  directory?: string
  filename?: string
  use_header?: boolean
  foreground?: boolean
}

export default async (
  uuid: string,
  data: PullFileRequestData
): Promise<void> => {
  await http.post(
    `/api/client/servers/${uuid}/files/pull`,
    {
      url: data.url,
      directory: data.directory || undefined,
      filename: data.filename || undefined,
      use_header: data.use_header || false,
      foreground: data.foreground || false,
    },
    {
      timeout: 300000,
      timeoutErrorMessage:
        'It looks like this file download is taking a long time. The file will appear once the download is completed.',
    }
  )
}
