export type ServerStatus =
  | 'installing'
  | 'install_failed'
  | 'reinstall_failed'
  | 'suspended'
  | 'restoring_backup'
  | null

// Response wrapper types for API responses
export interface ServerResponse<T = any> {
  data: T
  meta?: any
}

export interface WithAttributes {
  attributes: Record<string, any>
}

export interface ServerBackup {
  uuid: string
  isSuccessful: boolean
  isLocked: boolean
  name: string
  ignoredFiles: string
  checksum: string
  bytes: number
  createdAt: Date
  completedAt: Date | null
}

export interface ServerEggVariable {
  name: string
  description: string
  envVariable: string
  defaultValue: string
  serverValue: string | null
  isEditable: boolean
  rules: string[]
}

export interface FeatureLimits {
  databases: number
  allocations: number
  backups: number
}

// Basic server info interface for ServerContext
export interface ServerInfo {
  id: string
  uuid: string
  name: string
  description: string | null
  isInstalling: boolean
  isTransferring: boolean
  isNodeUnderMaintenance: boolean
  featureLimits?: FeatureLimits
}
