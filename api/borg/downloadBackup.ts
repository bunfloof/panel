import axios from 'axios'
import { borgConfig } from '@/config/borg'

/**
 * Download a backup or specific file from a backup
 * Returns the response directly for file download handling
 */
export const downloadBackup = async (
  serverUuid: string,
  backupName: string,
  filePath: string = '',
  bearerToken: string
): Promise<any> => {
  const url = filePath
    ? `${borgConfig.synBorgBaseUrl}/download/${serverUuid}/${backupName}/${filePath}`
    : `${borgConfig.synBorgBaseUrl}/download/${serverUuid}/${backupName}`

  const response = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
    },
    responseType: 'blob', // Important for file downloads
  })

  return response
}

/**
 * Helper function to trigger a download in the browser
 */
export const downloadBackupToFile = async (
  serverUuid: string,
  backupName: string,
  filePath: string = '',
  bearerToken: string,
  filename?: string
): Promise<void> => {
  const response = await downloadBackup(
    serverUuid,
    backupName,
    filePath,
    bearerToken
  )

  // Create a blob URL and trigger download
  const blob = new Blob([response.data])
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url

  // Use provided filename or extract from path/backup name
  const downloadFilename =
    filename ||
    (filePath ? filePath.split('/').pop() : `${backupName}.tar.gz`) ||
    'backup.tar.gz'

  link.download = downloadFilename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}
