import axios from 'axios'
import { borgConfig } from '@/config/borg'

interface SignedUrlResponse {
  success: boolean
  data?: {
    download_url: string
    expires_at: string
    expires_in_seconds: number
  }
  error?: string
}

interface GenerateSignedUrlOptions {
  paths?: string[]
  expiresInHours?: number
}

/**
 * Generate a signed download URL for a backup
 * This allows direct browser downloads without authentication headers
 */
export const generateSignedUrl = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string,
  options: GenerateSignedUrlOptions = {}
): Promise<SignedUrlResponse> => {
  const url = `${borgConfig.synBorgBaseUrl}/download/${serverUuid}/${backupName}/signed-url`

  const response = await axios.post(
    url,
    {
      paths: options.paths || [],
      expires_in_hours: options.expiresInHours || 24,
    },
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
    }
  )

  return response.data
}

/**
 * Download backup using signed URL - provides instant browser download
 * This is the recommended method for downloading backups
 */
export const downloadBackupWithSignedUrl = async (
  serverUuid: string,
  backupName: string,
  bearerToken: string,
  options: GenerateSignedUrlOptions = {}
): Promise<void> => {
  try {
    // Generate signed URL
    const signedUrlResponse = await generateSignedUrl(
      serverUuid,
      backupName,
      bearerToken,
      options
    )

    if (!signedUrlResponse.success || !signedUrlResponse.data) {
      throw new Error(
        signedUrlResponse.error || 'Failed to generate signed URL'
      )
    }

    // Direct browser download - instant feedback!
    window.location.href = signedUrlResponse.data.download_url
  } catch (error: any) {
    console.error('Error generating signed download URL:', error)
    throw new Error(
      error.response?.data?.error ||
        error.message ||
        'Failed to download backup'
    )
  }
}

/**
 * Download a backup file for viewing (returns content, not download)
 * This is used for file preview/viewing functionality
 */
export const downloadBackupForViewing = async (
  serverUuid: string,
  backupName: string,
  filePath: string,
  bearerToken: string
): Promise<string> => {
  const url = `${borgConfig.synBorgBaseUrl}/download/${serverUuid}/${backupName}/${filePath}`

  const response = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
    },
    responseType: 'text', // Get as text for file viewing
  })

  return response.data
}

/**
 * Download specific files from backup using signed URL
 */
export const downloadBackupFiles = async (
  serverUuid: string,
  backupName: string,
  filePaths: string[],
  bearerToken: string,
  expiresInHours: number = 24
): Promise<void> => {
  return downloadBackupWithSignedUrl(serverUuid, backupName, bearerToken, {
    paths: filePaths,
    expiresInHours,
  })
}
