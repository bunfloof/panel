import { kopiaConfig } from '@/config/kopia'
import { getEffectiveBeroRegion } from '@/stores/beroRegionStore'

/**
 * Resolve the base URL to use for download requests. Honors the user's
 * preferred Bero region (manual or auto-picked lowest ping). Falls back to
 * the main kopiaConfig.apiBaseUrl if anything goes wrong.
 */
const resolveDownloadBaseUrl = (): string => {
  try {
    return getEffectiveBeroRegion().url
  } catch {
    return kopiaConfig.apiBaseUrl
  }
}

/**
 * Build a direct download URL for a file/directory inside a snapshot.
 * The endpoint does not require auth headers, so the URL is safe to use as
 * the `href` of an `<a>` tag (which also lets users right-click → copy link).
 * @param serverUuid - Server UUID
 * @param snapshotId - Snapshot ID
 * @param objectId - Object ID of the file/directory to download
 * @param filename - Optional filename hint for the Content-Disposition header
 */
export const getDownloadUrl = (
  serverUuid: string,
  snapshotId: string,
  objectId: string,
  filename?: string
): string => {
  const base = resolveDownloadBaseUrl()
  let url = `${base}/api/v1/download/${serverUuid}/${snapshotId}?object_id=${objectId}`
  if (filename) {
    url += `&filename=${encodeURIComponent(filename)}`
  }
  return url
}

/**
 * Download a file or directory from a snapshot.
 * Opens the download URL directly in the browser for native download progress.
 */
export const downloadFromSnapshot = (
  serverUuid: string,
  snapshotId: string,
  objectId: string,
  filename?: string
): void => {
  const url = getDownloadUrl(serverUuid, snapshotId, objectId, filename)
  window.open(url, '_blank')
}
