export const availableZones = ['foxomy.net', 'foxo.my'] as const

export type Zone = (typeof availableZones)[number]
