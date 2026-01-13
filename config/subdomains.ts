export const availableZones = ['foxomy.net', 'foxo.my', 'server.tax'] as const

export type Zone = (typeof availableZones)[number]
