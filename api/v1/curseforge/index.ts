// Main functions
export { default as searchMods } from './searchMods'
export { default as getMinecraftVersions } from './getMinecraftVersions'
export { default as getCategories } from './getCategories'
export { default as getMod } from './getMod'
export { default as getModDescription } from './getModDescription'
export { getModFile } from './getModFile'
export { getModFiles } from './getModFiles'
export { getModFileChangelog } from './getModFileChangelog'

// Export types
export * from './types'

/**
 * Usage Examples:
 *
 * // Basic search for Minecraft mods
 * import { searchMods } from '@/api/v1/curseforge'
 *
 * const result = await searchMods({
 *   gameId: 432, // Minecraft
 *   pageSize: 20,
 * })
 *
 * // Search with filters
 * const filteredResult = await searchMods({
 *   gameId: 432,
 *   searchFilter: "JEI",
 *   gameVersion: "1.20.1",
 *   modLoaderType: ModLoaderType.Forge,
 *   sortField: ModsSearchSortField.Popularity,
 *   sortOrder: "desc",
 *   pageSize: 10,
 * })
 *
 * // Get Minecraft versions
 * const versions = await getMinecraftVersions()
 *
 * // Get categories
 * const categories = await getCategories(432)
 */
