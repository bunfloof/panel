export const kopiaConfig = {
  apiBaseUrl: 'https://kopia1.foxomy.com',
}

// Remember to change the apiBaseUrl to bero.foxomy.com in foxomy production

// Geographical download regions
// These endpoints are DOWNLOAD-ONLY - only /api/v1/download works on them.
// All other operations (browse, backups, policy, tasks, etc.) must use kopiaConfig.apiBaseUrl
export type BeroDownloadRegionId =
  | 'default'
  | 'los-angeles'
  | 'new-york'
  | 'frankfurt'
  | 'finland'

export interface BeroDownloadRegion {
  id: BeroDownloadRegionId
  name: string
  shortName: string
  url: string
  flagIcon: string
}

export const BERO_DOWNLOAD_REGIONS: BeroDownloadRegion[] = [
  {
    id: 'default',
    name: 'Dallas',
    shortName: 'Dallas',
    url: 'https://bero.foxomy.com',
    flagIcon: '/app/imgs/flags/usflag.svg',
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    shortName: 'Los Angeles',
    url: 'https://bero-la.foxomy.com',
    flagIcon: '/app/imgs/flags/usflag.svg',
  },
  {
    id: 'new-york',
    name: 'New York',
    shortName: 'New York',
    url: 'https://bero-ny.foxomy.com',
    flagIcon: '/app/imgs/flags/usflag.svg',
  },
  {
    id: 'frankfurt',
    name: 'Frankfurt',
    shortName: 'Frankfurt',
    url: 'https://bero-fra.foxomy.com',
    flagIcon: '/app/imgs/flags/deflag.svg',
  },
  {
    id: 'finland',
    name: 'Finland',
    shortName: 'Finland',
    url: 'https://bero-fin.foxomy.com',
    flagIcon: '/app/imgs/flags/fiflag.svg',
  },
]

export const DEFAULT_BERO_REGION_ID: BeroDownloadRegionId = 'default'

export const getBeroRegionById = (
  id: BeroDownloadRegionId
): BeroDownloadRegion =>
  BERO_DOWNLOAD_REGIONS.find((r) => r.id === id) ?? BERO_DOWNLOAD_REGIONS[0]
