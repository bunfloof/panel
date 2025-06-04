// Enums for CurseForge API
export enum ModsSearchSortField {
  Featured = 1,
  Popularity = 2,
  LastUpdated = 3,
  Name = 4,
  Author = 5,
  TotalDownloads = 6,
  Category = 7,
  GameVersion = 8,
  EarlyAccess = 9,
  FeaturedReleased = 10,
  ReleasedDate = 11,
  Rating = 12,
}

export enum ModLoaderType {
  Any = 0,
  Forge = 1,
  Cauldron = 2,
  LiteLoader = 3,
  Fabric = 4,
  Quilt = 5,
  NeoForge = 6,
}

export type SortOrder = 'asc' | 'desc'

// Search Parameters Interface
export interface SearchModsParams {
  gameId: number
  classId?: number
  categoryId?: number
  categoryIds?: string
  gameVersion?: string
  gameVersions?: string
  searchFilter?: string
  sortField?: ModsSearchSortField
  sortOrder?: SortOrder
  modLoaderType?: ModLoaderType
  modLoaderTypes?: string
  gameVersionTypeId?: number
  authorId?: number
  primaryAuthorId?: number
  slug?: string
  index?: number
  pageSize?: number
}

// Response Type Definitions
export interface ModLinks {
  websiteUrl: string
  wikiUrl: string
  issuesUrl: string
  sourceUrl: string
}

export interface Category {
  id: number
  gameId: number
  name: string
  slug: string
  url: string
  iconUrl: string
  dateModified: string
  isClass: boolean
  classId: number
  parentCategoryId: number
  displayIndex: number
}

// For backwards compatibility
export interface ModCategory extends Category {}

export interface ModAuthor {
  id: number
  name: string
  url: string
  avatarUrl?: string
}

export interface ModLogo {
  id: number
  modId: number
  title: string
  description: string
  thumbnailUrl: string
  url: string
}

export interface ModScreenshot {
  id: number
  modId: number
  title: string
  description: string
  thumbnailUrl: string
  url: string
}

export interface FileHash {
  value: string
  algo: number
}

export interface SortableGameVersion {
  gameVersionName: string
  gameVersionPadded: string
  gameVersion: string
  gameVersionReleaseDate: string
  gameVersionTypeId: number
}

export interface FileDependency {
  modId: number
  relationType: number
}

export interface FileModule {
  name: string
  fingerprint: number
}

export interface ModFile {
  id: number
  gameId: number
  modId: number
  isAvailable: boolean
  displayName: string
  fileName: string
  releaseType: FileReleaseType
  fileStatus: number
  hashes: FileHash[]
  fileDate: string
  fileLength: number
  downloadCount: number
  fileSizeOnDisk?: number
  downloadUrl: string
  gameVersions: string[]
  sortableGameVersions: SortableGameVersion[]
  dependencies: FileDependency[]
  alternateFileId?: number
  isServerPack: boolean
  serverPackFileId?: number
  fileFingerprint: number
  modules: FileModule[]
}

export interface FileIndex {
  gameVersion: string
  fileId: number
  filename: string
  releaseType: number
  gameVersionTypeId: number
  modLoader: number
}

export interface ServerAffiliation {
  isEnabled: boolean
  isDefaultBanner: boolean
  hasDiscount: boolean
  affiliationService: number
  customImageUrl?: string
  affiliationLink?: string
}

export interface Mod {
  id: number
  gameId: number
  name: string
  slug: string
  links: ModLinks
  summary: string
  status: number
  downloadCount: number
  isFeatured: boolean
  primaryCategoryId: number
  categories: ModCategory[]
  classId: number
  authors: ModAuthor[]
  logo: ModLogo
  screenshots: ModScreenshot[]
  mainFileId: number
  latestFiles: ModFile[]
  latestFilesIndexes: FileIndex[]
  latestEarlyAccessFilesIndexes: FileIndex[]
  dateCreated: string
  dateModified: string
  dateReleased: string
  allowModDistribution: boolean
  gamePopularityRank: number
  isAvailable: boolean
  thumbsUpCount: number
  rating?: number
}

// Extended mod details for individual mod pages
export interface ModDetails extends Mod {
  hasCommentsEnabled: boolean
  serverAffiliation?: ServerAffiliation
  featuredProjectTag: number
}

export interface SearchPagination {
  index: number
  pageSize: number
  resultCount: number
  totalCount: number
}

export interface SearchModsResponse {
  data: Mod[]
  pagination: Pagination
}

export interface Pagination {
  index: number
  pageSize: number
  resultCount: number
  totalCount: number
}

export interface ModDetailsResponse {
  data: ModDetails
}

export interface ModDescriptionResponse {
  data: string
}

// Categories response
export interface CategoriesResponse {
  data: Category[]
}

// Minecraft versions
export interface MinecraftVersion {
  id: number
  gameId: number
  versionString: string
  dateModified: string
}

export interface MinecraftVersionsResponse {
  data: MinecraftVersion[]
}

export enum FileReleaseType {
  Release = 1,
  Beta = 2,
  Alpha = 3,
}

export interface ModFileResponse {
  data: ModFile
}

export interface ModFilesResponse {
  data: ModFile[]
  pagination: Pagination
}

export interface ModFileChangelogResponse {
  data: string
}

export interface GetModFilesParams {
  gameVersion?: string
  modLoaderType?: ModLoaderType
  gameVersionTypeId?: number
  index?: number
  pageSize?: number
}
