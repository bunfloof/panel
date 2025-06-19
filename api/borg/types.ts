// Response wrapper for all borg API responses
export interface BorgResponse<T = any> {
  success: boolean
  data: T
  error: string | null
}

// Backup listing types
export interface BorgBackup {
  name: string
  timestamp: string
  size: number
  files: number
  locked: boolean
  status: string
  progress?: number
  message?: string
}

export interface BorgRepository {
  exists: boolean
  locked: boolean
  active_operation: boolean
  lock_files: string[]
  estimated_size: string
}

export interface BorgBackupData {
  backups: BorgBackup[]
  repository: BorgRepository
  is_backup_running: boolean
  is_restore_running: boolean
  active_operation_type: string | null
  cache_used: boolean
}

export type BorgBackupListResponse = BorgResponse<BorgBackupData>

// Restore operation types
export interface BorgRestoreOperation {
  operation_type: 'full_restore'
}

export type BorgRestoreResponse = BorgResponse<BorgRestoreOperation>

// Delete operation types
export interface BorgDeleteOperation {
  operation_type: 'full_restore' // Note: API returns this even for delete operations
}

export type BorgDeleteResponse = BorgResponse<BorgDeleteOperation>

// Backup operation types
export type BorgBackupResponse = BorgResponse<null>

// Progress types
export interface BorgProgress {
  operation_type: 'backup' | 'restore' | 'delete'
  server_uuid: string
  percentage: number
  files_processed: number
  total_files: number
  status: 'running' | 'completed' | 'failed'
  message: string | null
}

export type BorgProgressResponse = BorgResponse<BorgProgress | null>

// Browse types
export interface BorgBrowseEntry {
  name: string
  path: string
  is_directory: boolean
  size: number | null
  modified: string
}

export interface BorgBrowseData {
  current_path: string
  parent_path: string | null
  entries: BorgBrowseEntry[]
}

export type BorgBrowseResponse = BorgResponse<BorgBrowseData>

// Download types - no specific response type as it returns file data
export interface BorgDownloadOptions {
  serverUuid: string
  backupName: string
  filePath?: string
}

// Lock/Unlock operation types
export interface BorgLockOperation {
  operation_type: 'lock_backup' | 'unlock_backup'
}

export type BorgLockResponse = BorgResponse<BorgLockOperation>

// Status types
export interface BorgStatusRepository {
  exists: boolean
  locked: boolean
  active_operation: boolean
  lock_files: string[]
  estimated_size: string
}

export interface BorgStatusData {
  repository: BorgStatusRepository
  is_backup_running: boolean
  is_restore_running: boolean
  active_operation_type: string | null
  cache_used: boolean
}

export type BorgStatusResponse = BorgResponse<BorgStatusData>
