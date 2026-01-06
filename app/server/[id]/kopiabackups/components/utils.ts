/**
 * Format bytes to human readable string
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']

  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

/**
 * Format date to human readable string (e.g., "Jan 1, 2026 at 11:43 PM")
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString)

  // Check if date is valid
  if (isNaN(date.getTime())) {
    return 'Invalid date'
  }

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).replace(',', ' at')
}

/**
 * Format number with locale separators
 */
export function formatNumber(num: number): string {
  return num.toLocaleString()
}

/**
 * Calculate progress percentage from bytes
 */
export function calculateProgress(processed: number, estimated: number): number {
  if (!estimated || estimated === 0) return 0
  const progress = (processed / estimated) * 100
  return Math.min(100, Math.max(0, progress))
}

/**
 * Format duration between two dates
 */
export function formatDuration(startTime: string, endTime?: string | null): string {
  const start = new Date(startTime)
  const end = endTime ? new Date(endTime) : new Date()
  
  const diffMs = end.getTime() - start.getTime()
  const diffSecs = Math.floor(diffMs / 1000)
  
  if (diffSecs < 60) {
    return `${diffSecs}s`
  }
  
  const minutes = Math.floor(diffSecs / 60)
  const seconds = diffSecs % 60
  
  if (minutes < 60) {
    return `${minutes}m ${seconds}s`
  }
  
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  
  return `${hours}h ${remainingMinutes}m`
}

/**
 * Format interval seconds to human readable
 */
export function formatIntervalSeconds(seconds: number): string {
  if (seconds === 0) return 'Disabled'
  
  if (seconds < 60) {
    return `${seconds} seconds`
  }
  
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''}`
  }
  
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  
  if (hours < 24) {
    if (remainingMinutes === 0) {
      return `${hours} hour${hours !== 1 ? 's' : ''}`
    }
    return `${hours}h ${remainingMinutes}m`
  }
  
  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24
  
  if (remainingHours === 0) {
    return `${days} day${days !== 1 ? 's' : ''}`
  }
  return `${days}d ${remainingHours}h`
}

/**
 * Get task kind display name
 */
export function getTaskKindLabel(kind: string): string {
  switch (kind) {
    case 'Snapshot':
      return 'Backup'
    case 'Restore':
      return 'Restore'
    default:
      return kind
  }
}

/**
 * Get task status color
 */
export function getTaskStatusColor(status: string): string {
  switch (status) {
    case 'RUNNING':
      return 'text-blue-500'
    case 'SUCCESS':
      return 'text-green-500'
    case 'FAILED':
      return 'text-red-500'
    case 'CANCELLED':
      return 'text-yellow-500'
    default:
      return 'text-muted-foreground'
  }
}

/**
 * Parse retention badge text
 */
export function parseRetentionReason(reason: string): { label: string; variant: 'default' | 'secondary' | 'outline' } {
  if (reason.startsWith('latest-')) {
    return { label: reason, variant: 'secondary' }
  }
  if (reason === 'pinned') {
    return { label: 'Pinned', variant: 'default' }
  }
  return { label: reason, variant: 'outline' }
}

/**
 * Format relative time for a future date (e.g., "in 2 hours", "in 30 minutes")
 */
export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  
  if (isNaN(date.getTime())) {
    return 'Unknown'
  }
  
  const diffMs = date.getTime() - now.getTime()
  
  // If in the past, return "now" or "overdue"
  if (diffMs <= 0) {
    return 'any moment'
  }
  
  const diffSecs = Math.floor(diffMs / 1000)
  const diffMins = Math.floor(diffSecs / 60)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)
  
  if (diffMins < 1) {
    return 'in less than a minute'
  }
  
  if (diffMins < 60) {
    return `in ${diffMins} minute${diffMins !== 1 ? 's' : ''}`
  }
  
  if (diffHours < 24) {
    const remainingMins = diffMins % 60
    if (remainingMins === 0) {
      return `in ${diffHours} hour${diffHours !== 1 ? 's' : ''}`
    }
    return `in ${diffHours}h ${remainingMins}m`
  }
  
  const remainingHours = diffHours % 24
  if (remainingHours === 0) {
    return `in ${diffDays} day${diffDays !== 1 ? 's' : ''}`
  }
  return `in ${diffDays}d ${remainingHours}h`
}

