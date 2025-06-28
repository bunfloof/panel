// MCJars API Response Types

export interface TypesResponse {
  success: boolean
  types: {
    [category: string]: {
      [typeKey: string]: ServerType
    }
  }
}

export interface ServerType {
  name: string
  icon: string
  color: string
  homepage: string
  deprecated: boolean
  experimental: boolean
  description: string
  categories: string[]
  compatibility: string[]
  builds: number
  versions: {
    minecraft: number
    project: number
  }
}

export interface BuildsResponse {
  success: boolean
  builds: {
    [version: string]: VersionBuild
  }
}

export interface VersionBuild {
  type: 'RELEASE' | 'SNAPSHOT' | 'BETA' | 'ALPHA'
  supported: boolean
  java: number
  builds: number
  created: string
  latest: BuildInfo
}

export interface BuildInfo {
  id: number
  versionId: string
  projectVersionId: string | null
  type: string
  experimental: boolean
  name: string
  buildNumber: number
  jarUrl: string
  jarSize: number
  zipUrl: string | null
  zipSize: number | null
  installation: InstallationStep[][]
  changes: string[]
  created: string
}

export interface InstallationStep {
  type: 'download' | 'remove' | 'unzip'
  url?: string
  file?: string
  size?: number
  location?: string
}

export interface VersionBuildsResponse {
  success: boolean
  builds: VersionBuildInfo[]
}

export interface VersionBuildInfo {
  id: number
  versionId: string
  projectVersionId: string | null
  type: string
  experimental: boolean
  name: string
  buildNumber: number
  jarUrl: string | null
  jarSize: number | null
  zipUrl: string | null
  zipSize: number | null
  installation: InstallationStep[][]
  changes: string[]
  created: string | null
}

export interface BuildByHashResponse {
  success: boolean
  build: BuildInfo
  latest: BuildInfo
  version: {
    id: string
    type: 'RELEASE' | 'SNAPSHOT' | 'BETA' | 'ALPHA'
    supported: boolean
    java: number
    builds: number
    created: string
  }
}

export interface FileHashResponse {
  server_uuid: string
  file_path: string
  sha256_hash: string
  file_size: number
}

export type ServerTypeKey =
  | 'PAPER'
  | 'FORGE'
  | 'PURPUR'
  | 'FOLIA'
  | 'ARCLIGHT'
  | 'LOOHP_LIMBO'
  | 'SPIGOT'
  | 'BUKKIT'
  | 'CRAFTBUKKIT'
  | 'VANILLA'
  | 'FABRIC'
  | 'QUILT'
  | 'NEOFORGE'
  | 'VELOCITY'
  | 'WATERFALL'
  | 'BUNGEECORD'
  | 'SPONGE'
  | 'MOHIST'
  | 'CATSERVER'
