export const autoSubdomainConfig = {
  // Nest ID for Minecraft servers - auto subdomains are only created for these
  minecraftNestId: 1,
} as const

export type AutoSubdomainConfig = typeof autoSubdomainConfig
