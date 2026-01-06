import { kopiaConfig } from '@/config/kopia'

/**
 * Download a file or directory from a snapshot
 * Opens the download URL directly in the browser for native download progress
 * @param serverUuid - Server UUID
 * @param snapshotId - Snapshot ID
 * @param objectId - Object ID of the file/directory to download
 * @param filename - Optional filename for the download
 */
export const downloadFromSnapshot = (
  serverUuid: string,
  snapshotId: string,
  objectId: string,
  filename?: string
): void => {
  let url = `${kopiaConfig.apiBaseUrl}/api/v1/download/${serverUuid}/${snapshotId}?object_id=${objectId}`
  
  if (filename) {
    url += `&filename=${encodeURIComponent(filename)}`
  }
  
  // Open in new tab - browser will handle the download with native progress
  window.open(url, '_blank')
}

/**
 * Get the download URL for a file/directory (requires auth header, not usable in <a> tags directly)
 */
export const getDownloadUrl = (
  serverUuid: string,
  snapshotId: string,
  objectId: string
): string => {
  return `${kopiaConfig.apiBaseUrl}/api/v1/download/${serverUuid}/${snapshotId}?object_id=${objectId}`
}

