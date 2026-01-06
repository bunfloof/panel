// Kopia API Types

// Snapshot/Backup types
export interface KopiaSnapshot {
  id: string
  description: string
  start_time: string
  end_time: string
  incomplete_reason: string | null
  root_entry: string
  retention_reasons: string[]
  pins: string[]
  is_pinned: boolean
  summary: {
    size: number
    files: number
    dirs: number
  }
}

export interface KopiaBackupsResponse {
  snapshots: KopiaSnapshot[]
  total_count: number
  next_snapshot_time: string | null
}

// Task types
export interface KopiaTaskCounters {
  estimated_bytes?: number
  estimated_files?: number
  hashed_bytes: number
  hashed_files: number
  cached_bytes: number
  cached_files: number
  processed_bytes: number
  processed_files: number
  uploaded_bytes: number
  excluded_files?: number
  excluded_dirs?: number
  errors: number
  restored_total_file_size?: number
  restored_files?: number
  restored_dirs?: number
  skipped_files?: number
  skipped_dirs?: number
  ignored_errors?: number
}

export interface KopiaTask {
  id: string
  kind: 'Snapshot' | 'Restore' | string
  description: string
  status: 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | string
  start_time: string
  end_time: string | null
  counters: KopiaTaskCounters
}

// Policy types
export interface KopiaPolicy {
  server_uuid: string
  snapshot_interval_seconds: number
  keep_latest: number
  pinned_count: number
  effective_keep_latest: number
  ignore_patterns?: string[]
}

// API Response types
export interface KopiaSuccessResponse {
  success: boolean
  message: string
}

export interface KopiaBackupResponse extends KopiaSuccessResponse {
  // Just success and message
}

export interface KopiaDeleteResponse extends KopiaSuccessResponse {
  snapshot_id: string
}

export interface KopiaBulkDeleteResponse extends KopiaSuccessResponse {
  deleted_count: number
  skipped_pinned: string[]
}

export interface KopiaUpdateResponse extends KopiaSuccessResponse {
  snapshot_id: string
}

export interface KopiaPinResponse extends KopiaSuccessResponse {
  snapshot_id: string
}

export interface KopiaRestoreResponse extends KopiaSuccessResponse {
  task_id: string
  snapshot_id: string
  target_server_uuid: string
  target_path: string
}

export interface KopiaCancelTaskResponse extends KopiaSuccessResponse {
  // Just success and message
}

// Request types
export interface KopiaRestoreRequest {
  object_id?: string
  target_path?: string
  target_server_uuid?: string
}

// Browse types
export interface KopiaBrowseEntrySummary {
  size: number
  files: number
  dirs: number
}

export interface KopiaBrowseEntry {
  name: string
  type: 'file' | 'directory'
  modified: string
  object_id: string
  size?: number // Only for files
  summary?: KopiaBrowseEntrySummary // Only for directories
}

export interface KopiaBrowseResponse {
  object_id: string
  entries: KopiaBrowseEntry[]
  summary: KopiaBrowseEntrySummary
}

export interface KopiaPolicyUpdateRequest {
  snapshot_interval_seconds?: number
  keep_latest?: number
  ignore_patterns?: string[]
}

