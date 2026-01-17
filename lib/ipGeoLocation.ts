// IP Geolocation using WebSocket API
// Connects to wss://ipgeows.foxomy.com/ for IP location data

export interface IPGeoData {
  city: string
  region: string
  country: string
}

// US State name to abbreviation mapping
const US_STATE_ABBREVIATIONS: Record<string, string> = {
  'Alabama': 'AL',
  'Alaska': 'AK',
  'Arizona': 'AZ',
  'Arkansas': 'AR',
  'California': 'CA',
  'Colorado': 'CO',
  'Connecticut': 'CT',
  'Delaware': 'DE',
  'Florida': 'FL',
  'Georgia': 'GA',
  'Hawaii': 'HI',
  'Idaho': 'ID',
  'Illinois': 'IL',
  'Indiana': 'IN',
  'Iowa': 'IA',
  'Kansas': 'KS',
  'Kentucky': 'KY',
  'Louisiana': 'LA',
  'Maine': 'ME',
  'Maryland': 'MD',
  'Massachusetts': 'MA',
  'Michigan': 'MI',
  'Minnesota': 'MN',
  'Mississippi': 'MS',
  'Missouri': 'MO',
  'Montana': 'MT',
  'Nebraska': 'NE',
  'Nevada': 'NV',
  'New Hampshire': 'NH',
  'New Jersey': 'NJ',
  'New Mexico': 'NM',
  'New York': 'NY',
  'North Carolina': 'NC',
  'North Dakota': 'ND',
  'Ohio': 'OH',
  'Oklahoma': 'OK',
  'Oregon': 'OR',
  'Pennsylvania': 'PA',
  'Rhode Island': 'RI',
  'South Carolina': 'SC',
  'South Dakota': 'SD',
  'Tennessee': 'TN',
  'Texas': 'TX',
  'Utah': 'UT',
  'Vermont': 'VT',
  'Virginia': 'VA',
  'Washington': 'WA',
  'West Virginia': 'WV',
  'Wisconsin': 'WI',
  'Wyoming': 'WY',
  'District of Columbia': 'DC',
  'Puerto Rico': 'PR',
  'Guam': 'GU',
  'American Samoa': 'AS',
  'U.S. Virgin Islands': 'VI',
  'Northern Mariana Islands': 'MP',
}

export function getStateAbbreviation(stateName: string, country: string): string {
  if (country !== 'US') return stateName
  return US_STATE_ABBREVIATIONS[stateName] || stateName
}

export function formatLocation(data: IPGeoData): string {
  const region = getStateAbbreviation(data.region, data.country)
  return `${data.city}, ${region}, ${data.country}`
}

// Cache for IP geolocation data
const ipCache = new Map<string, IPGeoData>()

// Pending requests to avoid duplicate WebSocket requests
const pendingRequests = new Map<string, Promise<IPGeoData | null>>()

// WebSocket singleton
let ws: WebSocket | null = null
let wsConnecting = false
let wsReady = false
const messageHandlers = new Map<string, (data: IPGeoData | null) => void>()

function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

function ensureWebSocket(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws && wsReady) {
      resolve()
      return
    }

    if (wsConnecting) {
      // Wait for existing connection attempt
      const checkReady = setInterval(() => {
        if (wsReady) {
          clearInterval(checkReady)
          resolve()
        }
      }, 50)
      return
    }

    wsConnecting = true

    try {
      ws = new WebSocket('wss://ipgeows.foxomy.com/')

      ws.onopen = () => {
        wsReady = true
        wsConnecting = false
        resolve()
      }

      ws.onmessage = (event) => {
        try {
          const response = JSON.parse(event.data)
          if (response.api === 'ipinfo' && response.id) {
            const handler = messageHandlers.get(response.id)
            if (handler) {
              if (response.data) {
                const geoData: IPGeoData = {
                  city: response.data.city || '',
                  region: response.data.region || '',
                  country: response.data.country || '',
                }
                handler(geoData)
              } else {
                handler(null)
              }
              messageHandlers.delete(response.id)
            }
          }
        } catch (e) {
          console.error('[IPGeo] Failed to parse response:', e)
        }
      }

      ws.onerror = (error) => {
        console.error('[IPGeo] WebSocket error:', error)
        wsConnecting = false
        wsReady = false
        reject(error)
      }

      ws.onclose = () => {
        wsReady = false
        wsConnecting = false
        ws = null
        // Reject all pending handlers
        messageHandlers.forEach((handler) => handler(null))
        messageHandlers.clear()
      }
    } catch (e) {
      wsConnecting = false
      reject(e)
    }
  })
}

export async function getIPLocation(ip: string): Promise<IPGeoData | null> {
  // Check cache first
  if (ipCache.has(ip)) {
    return ipCache.get(ip)!
  }

  // Check if there's already a pending request for this IP
  if (pendingRequests.has(ip)) {
    return pendingRequests.get(ip)!
  }

  // Create new request
  const requestPromise = (async (): Promise<IPGeoData | null> => {
    try {
      await ensureWebSocket()

      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return null
      }

      const requestId = generateRequestId()

      return new Promise((resolve) => {
        // Set up handler for response
        messageHandlers.set(requestId, (data) => {
          pendingRequests.delete(ip)
          if (data) {
            ipCache.set(ip, data)
          }
          resolve(data)
        })

        // Send request
        ws!.send(JSON.stringify({
          api: 'ipinfo',
          ip: ip,
          id: requestId,
        }))

        // Timeout after 10 seconds
        setTimeout(() => {
          if (messageHandlers.has(requestId)) {
            messageHandlers.delete(requestId)
            pendingRequests.delete(ip)
            resolve(null)
          }
        }, 10000)
      })
    } catch (e) {
      console.error('[IPGeo] Error getting IP location:', e)
      pendingRequests.delete(ip)
      return null
    }
  })()

  pendingRequests.set(ip, requestPromise)
  return requestPromise
}

// Hardcoded location for system users (bun/adm) with no IP
export const SYSTEM_USER_IP = '131.179.142.8'
export const SYSTEM_USER_LOCATION: IPGeoData = {
  city: 'Los Angeles',
  region: 'California',
  country: 'US',
}

// Pre-cache the system user location
ipCache.set(SYSTEM_USER_IP, SYSTEM_USER_LOCATION)
