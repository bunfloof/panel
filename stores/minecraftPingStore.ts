import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

// WebSocket endpoint for dedicated pinging
const PING_WS_URL = 'wss://dfw1-minecraftping-extended.foxomy.com'

// Keepalive interval (2 minutes in milliseconds)
const KEEPALIVE_INTERVAL = 2 * 60 * 1000

// Default Multicraft ping interval (10 seconds)
const DEFAULT_MULTICRAFT_INTERVAL = 10

// Reconnection settings
const RECONNECT_DELAY = 3000 // 3 seconds
const MAX_RECONNECT_ATTEMPTS = 10

// Grace period for kicked players (don't show them in ping updates for this duration)
const KICK_GRACE_PERIOD = 10000 // 10 seconds

interface PlayerInfo {
  name: string
  id: string
}

interface PingResponse {
  id?: string
  server: string
  latency?: number
  players?: {
    online: number
    max: number
    sample?: PlayerInfo[]
  }
  message?: string
  action?: string
  success?: boolean
  pingDisabled?: boolean
  isBedrock?: boolean
}

interface MinecraftPingPreferences {
  pingEnabled: boolean
  isBedrock: boolean
}

type PingMethod = 'websocket' | 'multicraft'

interface MinecraftPingState {
  // Connection state (for dedicated websocket)
  ws: WebSocket | null
  isConnected: boolean
  currentServer: string | null // "ip:port"
  subscriptionId: string | null

  // Ping data
  playerCount: number
  maxPlayers: number
  playerSample: PlayerInfo[]
  latency: number
  isPingDisabled: boolean
  isLoadingPlayers: boolean // True until we receive first ping response

  // Preferences (stored on remote websocket)
  preferences: MinecraftPingPreferences
  preferencesLoading: boolean

  // Multicraft ping settings (stored locally)
  pingMethod: PingMethod
  multicraftInterval: number // seconds

  // Actions
  connect: (address: string, port: number) => void
  disconnect: () => void
  subscribe: (address: string, port: number) => void
  unsubscribe: () => void
  getPreferences: (address: string, port: number, showLoading?: boolean) => void
  setPreferences: (
    address: string,
    port: number,
    pingEnabled: boolean,
    isBedrock: boolean
  ) => Promise<void>
  setPingMethod: (method: PingMethod) => void
  setMulticraftInterval: (seconds: number) => void
  parseMulticraftOutput: (output: string) => void
  startMulticraftPing: (
    sendCommand: (cmd: string) => void,
    isServerOnline: () => boolean
  ) => void
  stopMulticraftPing: () => void
  removePlayersOptimistically: (playerNames: string[]) => void
  reset: () => void
}

// Multicraft ping interval reference
let multicraftPingInterval: NodeJS.Timeout | null = null

// Reconnection state (outside store to persist across reconnects)
let shouldReconnect = true
let reconnectTimeout: NodeJS.Timeout | null = null
let reconnectAttempts = 0
let lastConnectedAddress: string | null = null
let lastConnectedPort: number | null = null

// Kicked players grace period tracking (player name lowercase -> kick timestamp)
const kickedPlayersGrace: Map<string, number> = new Map()

// Filter out recently kicked players from a player list
function filterKickedPlayers<T extends { name: string }>(players: T[]): T[] {
  const now = Date.now()
  // Clean up expired entries
  kickedPlayersGrace.forEach((kickTime, name) => {
    if (now - kickTime > KICK_GRACE_PERIOD) {
      kickedPlayersGrace.delete(name)
    }
  })
  // Filter out players still in grace period
  return players.filter((p) => !kickedPlayersGrace.has(p.name.toLowerCase()))
}

// Parse the minecraft:list console output
// Example: "[14:40:12 INFO]: There are 2 of a max of 20 players online: Foxomy, furfest"
function parseListOutput(
  output: string
): { online: number; max: number; players: string[] } | null {
  // Remove ANSI escape codes
  const cleanOutput = output
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/\r/g, '')

  // Match pattern: "There are X of a max of Y players online"
  const match = cleanOutput.match(
    /There are (\d+) of a max of (\d+) players online(?::\s*(.*))?/i
  )

  if (match) {
    const online = parseInt(match[1], 10)
    const max = parseInt(match[2], 10)
    const playerList = match[3]
      ? match[3]
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p.length > 0)
      : []

    return { online, max, players: playerList }
  }

  return null
}

export const useMinecraftPingStore = create<MinecraftPingState>()(
  devtools(
    persist(
      (set, get) => {
        let keepaliveInterval: NodeJS.Timeout | null = null

        const clearKeepalive = () => {
          if (keepaliveInterval) {
            clearInterval(keepaliveInterval)
            keepaliveInterval = null
          }
        }

        const startKeepalive = (ws: WebSocket) => {
          clearKeepalive()
          keepaliveInterval = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              console.log('[MinecraftPing] Sending keepalive ping')
              ws.send('ping')
            }
          }, KEEPALIVE_INTERVAL)
        }

        return {
          // Initial state
          ws: null,
          isConnected: false,
          currentServer: null,
          subscriptionId: null,
          playerCount: 0,
          maxPlayers: 0,
          playerSample: [],
          latency: 0,
          isPingDisabled: false,
          isLoadingPlayers: true,
          preferences: {
            pingEnabled: true,
            isBedrock: false,
          },
          preferencesLoading: false,
          pingMethod: 'websocket',
          multicraftInterval: DEFAULT_MULTICRAFT_INTERVAL,

          connect: (address: string, port: number) => {
            const state = get()

            // Don't connect if using multicraft ping
            if (state.pingMethod === 'multicraft') {
              console.log(
                '[MinecraftPing] Using Multicraft ping, skipping WebSocket connection'
              )
              return
            }

            const serverKey = `${address}:${port}`

            // Already connected to this server
            if (
              state.ws &&
              state.currentServer === serverKey &&
              state.ws.readyState === WebSocket.OPEN
            ) {
              console.log('[MinecraftPing] Already connected to', serverKey)
              return
            }

            // Clear any pending reconnect
            if (reconnectTimeout) {
              clearTimeout(reconnectTimeout)
              reconnectTimeout = null
            }

            // Disconnect from previous server if any
            if (state.ws) {
              console.log('[MinecraftPing] Disconnecting from previous server')
              // Temporarily disable reconnect for the disconnect
              shouldReconnect = false
              state.ws.close()
            }

            // Store connection params for reconnection
            lastConnectedAddress = address
            lastConnectedPort = port
            shouldReconnect = true

            console.log(
              '[MinecraftPing] Connecting to WebSocket for',
              serverKey
            )

            const ws = new WebSocket(PING_WS_URL)

            ws.onopen = () => {
              console.log('[MinecraftPing] WebSocket connected')
              // Reset reconnect attempts on successful connection
              reconnectAttempts = 0
              set({ isConnected: true })
              startKeepalive(ws)

              // Get preferences first, then subscribe
              get().getPreferences(address, port)

              // Subscribe after a short delay to let preferences load
              setTimeout(() => {
                get().subscribe(address, port)
              }, 100)
            }

            ws.onmessage = (event) => {
              // Handle pong response
              if (event.data === 'pong') {
                console.log('[MinecraftPing] Received pong')
                return
              }

              try {
                const data: PingResponse = JSON.parse(event.data)
                console.log('[MinecraftPing] Received:', data)

                // Handle preference response - detect by id prefix or specific response fields
                const isPreferencesResponse =
                  (data.id && data.id.startsWith('pref-')) ||
                  data.message === 'No preferences found for this server' ||
                  data.pingDisabled !== undefined ||
                  data.isBedrock !== undefined

                if (isPreferencesResponse) {
                  if (data.message === 'No preferences found for this server') {
                    // Default preferences - ping enabled, not bedrock
                    console.log(
                      '[MinecraftPing] Default preferences (no custom settings)'
                    )
                    set({
                      preferences: { pingEnabled: true, isBedrock: false },
                      preferencesLoading: false,
                      isPingDisabled: false,
                    })
                  } else {
                    // Custom preferences found
                    console.log('[MinecraftPing] Custom preferences:', data)
                    set({
                      preferences: {
                        pingEnabled: !data.pingDisabled,
                        isBedrock: data.isBedrock || false,
                      },
                      preferencesLoading: false,
                      isPingDisabled: data.pingDisabled || false,
                    })
                  }
                  return
                }

                // Handle action responses (disablePing, enablePing, setBedrock, unsetBedrock)
                // We don't need to refresh preferences since we optimistically update state
                if (data.action && data.success !== undefined) {
                  console.log(
                    '[MinecraftPing] Action response:',
                    data.action,
                    data.success
                  )
                  return
                }

                // Handle ping disabled message
                if (data.message === 'Pinging is disabled for this server') {
                  set({
                    isPingDisabled: true,
                    playerCount: 0,
                    maxPlayers: 0,
                    playerSample: [],
                    latency: 0,
                    isLoadingPlayers: false,
                  })
                  return
                }

                // Handle regular ping response
                if (data.players) {
                  const rawSample = data.players.sample || []
                  const filteredSample = filterKickedPlayers(rawSample)
                  const kickedCount = rawSample.length - filteredSample.length

                  set({
                    playerCount: Math.max(0, data.players.online - kickedCount),
                    maxPlayers: data.players.max,
                    playerSample: filteredSample,
                    latency: data.latency || 0,
                    isPingDisabled: false,
                    isLoadingPlayers: false,
                  })
                }
              } catch (e) {
                console.error('[MinecraftPing] Failed to parse message:', e)
              }
            }

            ws.onclose = () => {
              console.log('[MinecraftPing] WebSocket closed')
              clearKeepalive()
              set({
                isConnected: false,
                ws: null,
                subscriptionId: null,
              })

              // Auto-reconnect if we should
              if (
                shouldReconnect &&
                lastConnectedAddress &&
                lastConnectedPort
              ) {
                reconnectAttempts++

                if (reconnectAttempts <= MAX_RECONNECT_ATTEMPTS) {
                  console.log(
                    `[MinecraftPing] Scheduling reconnect attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${RECONNECT_DELAY}ms`
                  )
                  reconnectTimeout = setTimeout(() => {
                    if (
                      shouldReconnect &&
                      lastConnectedAddress &&
                      lastConnectedPort
                    ) {
                      console.log('[MinecraftPing] Attempting reconnect...')
                      get().connect(lastConnectedAddress, lastConnectedPort)
                    }
                  }, RECONNECT_DELAY)
                } else {
                  console.log(
                    '[MinecraftPing] Max reconnect attempts reached, giving up'
                  )
                  reconnectAttempts = 0
                }
              }
            }

            ws.onerror = (error) => {
              console.error('[MinecraftPing] WebSocket error:', error)
            }

            set({
              ws,
              currentServer: serverKey,
              subscriptionId: `sub-${Date.now()}`,
              // Reset ping data when connecting to new server
              playerCount: 0,
              maxPlayers: 0,
              playerSample: [],
              latency: 0,
              isPingDisabled: false,
              isLoadingPlayers: true,
              preferencesLoading: true,
            })
          },

          disconnect: () => {
            const { ws } = get()

            // Disable auto-reconnect for manual disconnect
            shouldReconnect = false
            reconnectAttempts = 0
            lastConnectedAddress = null
            lastConnectedPort = null

            // Clear any pending reconnect
            if (reconnectTimeout) {
              clearTimeout(reconnectTimeout)
              reconnectTimeout = null
            }

            clearKeepalive()
            if (ws) {
              ws.close()
            }
            set({
              ws: null,
              isConnected: false,
              currentServer: null,
              subscriptionId: null,
            })
          },

          subscribe: (address: string, port: number) => {
            const { ws, subscriptionId, pingMethod } = get()

            // Don't subscribe if using multicraft ping
            if (pingMethod === 'multicraft') {
              return
            }

            if (!ws || ws.readyState !== WebSocket.OPEN) {
              console.log(
                '[MinecraftPing] Cannot subscribe - WebSocket not ready'
              )
              return
            }

            const message = {
              action: 'subscribe',
              address,
              port,
              id: subscriptionId,
            }

            console.log('[MinecraftPing] Subscribing:', message)
            ws.send(JSON.stringify(message))
          },

          unsubscribe: () => {
            // Just disconnect for now as there's no explicit unsubscribe action
            get().disconnect()
          },

          getPreferences: (
            address: string,
            port: number,
            showLoading = true
          ) => {
            const { ws, pingMethod } = get()

            // Don't fetch preferences if using multicraft ping
            if (pingMethod === 'multicraft') {
              set({ preferencesLoading: false })
              return
            }

            if (!ws || ws.readyState !== WebSocket.OPEN) {
              console.log(
                '[MinecraftPing] Cannot get preferences - WebSocket not ready'
              )
              return
            }

            if (showLoading) {
              set({ preferencesLoading: true })
            }

            const message = {
              action: 'getPreferences',
              address,
              port,
              id: `pref-${Date.now()}`,
            }

            console.log('[MinecraftPing] Getting preferences:', message)
            ws.send(JSON.stringify(message))
          },

          setPreferences: async (
            address: string,
            port: number,
            pingEnabled: boolean,
            isBedrock: boolean
          ) => {
            const { ws, preferences, pingMethod } = get()

            // Don't set preferences if using multicraft ping
            if (pingMethod === 'multicraft') {
              return
            }

            if (!ws || ws.readyState !== WebSocket.OPEN) {
              console.log(
                '[MinecraftPing] Cannot set preferences - WebSocket not ready'
              )
              return
            }

            // Determine what changed and send appropriate actions
            const actions: { action: string }[] = []

            if (pingEnabled !== preferences.pingEnabled) {
              actions.push({
                action: pingEnabled ? 'enablePing' : 'disablePing',
              })
            }

            if (isBedrock !== preferences.isBedrock) {
              actions.push({
                action: isBedrock ? 'setBedrock' : 'unsetBedrock',
              })
            }

            // Send each action
            for (const { action } of actions) {
              const message = {
                action,
                address,
                port,
                id: `${action}-${Date.now()}`,
              }
              console.log('[MinecraftPing] Sending preference action:', message)
              ws.send(JSON.stringify(message))
            }

            // Optimistically update local state
            set({
              preferences: { pingEnabled, isBedrock },
              isPingDisabled: !pingEnabled,
            })

            // If ping was re-enabled, re-subscribe
            if (pingEnabled && !preferences.pingEnabled) {
              setTimeout(() => {
                get().subscribe(address, port)
              }, 500)
            }
          },

          setPingMethod: (method: PingMethod) => {
            const currentMethod = get().pingMethod

            if (method === currentMethod) return

            console.log('[MinecraftPing] Switching ping method to:', method)

            if (method === 'multicraft') {
              // Disconnect from dedicated websocket when switching to multicraft
              // This also clears reconnect state
              get().disconnect()
            }

            // Stop any running multicraft ping
            get().stopMulticraftPing()

            // Clear reconnect state
            shouldReconnect = false
            reconnectAttempts = 0
            if (reconnectTimeout) {
              clearTimeout(reconnectTimeout)
              reconnectTimeout = null
            }

            set({
              pingMethod: method,
              // Reset player data when switching methods
              playerCount: 0,
              maxPlayers: 0,
              playerSample: [],
              latency: 0,
              isPingDisabled: false,
              isLoadingPlayers: true,
            })
          },

          setMulticraftInterval: (seconds: number) => {
            // Clamp between 5 and 300 seconds
            const clampedSeconds = Math.max(5, Math.min(300, seconds))
            set({ multicraftInterval: clampedSeconds })
          },

          parseMulticraftOutput: (output: string) => {
            const result = parseListOutput(output)

            if (result) {
              console.log('[MinecraftPing] Parsed Multicraft output:', result)
              const rawSample = result.players.map((name) => ({ name, id: '' }))
              const filteredSample = filterKickedPlayers(rawSample)
              const kickedCount = rawSample.length - filteredSample.length

              set({
                playerCount: Math.max(0, result.online - kickedCount),
                maxPlayers: result.max,
                playerSample: filteredSample,
                isLoadingPlayers: false,
              })
            }
          },

          startMulticraftPing: (
            sendCommand: (cmd: string) => void,
            isServerOnline: () => boolean
          ) => {
            const { pingMethod, multicraftInterval } = get()

            if (pingMethod !== 'multicraft') {
              console.log('[MinecraftPing] Not using Multicraft ping, skipping')
              return
            }

            // Clear any existing interval
            get().stopMulticraftPing()

            console.log(
              '[MinecraftPing] Starting Multicraft ping with interval:',
              multicraftInterval,
              'seconds'
            )

            // Send initial command if server is online
            if (isServerOnline()) {
              console.log(
                '[MinecraftPing] Sending initial minecraft:list command'
              )
              sendCommand('minecraft:list')
            }

            // Set up interval
            multicraftPingInterval = setInterval(() => {
              if (isServerOnline()) {
                console.log('[MinecraftPing] Sending minecraft:list command')
                sendCommand('minecraft:list')
              }
            }, multicraftInterval * 1000)
          },

          stopMulticraftPing: () => {
            if (multicraftPingInterval) {
              console.log('[MinecraftPing] Stopping Multicraft ping')
              clearInterval(multicraftPingInterval)
              multicraftPingInterval = null
            }
          },

          removePlayersOptimistically: (playerNames: string[]) => {
            const { playerSample, playerCount } = get()
            const now = Date.now()
            const namesToRemove = new Set(
              playerNames.map((n) => n.toLowerCase())
            )

            // Add kicked players to grace period map
            playerNames.forEach((name) => {
              kickedPlayersGrace.set(name.toLowerCase(), now)
            })

            const newPlayerSample = playerSample.filter(
              (p) => !namesToRemove.has(p.name.toLowerCase())
            )
            const removedCount = playerSample.length - newPlayerSample.length

            set({
              playerSample: newPlayerSample,
              playerCount: Math.max(0, playerCount - removedCount),
            })
          },

          reset: () => {
            // Clear reconnect state
            shouldReconnect = false
            reconnectAttempts = 0
            lastConnectedAddress = null
            lastConnectedPort = null
            if (reconnectTimeout) {
              clearTimeout(reconnectTimeout)
              reconnectTimeout = null
            }

            // Clear kicked players grace period
            kickedPlayersGrace.clear()

            get().disconnect()
            get().stopMulticraftPing()
            set({
              preferences: {
                pingEnabled: true,
                isBedrock: false,
              },
              preferencesLoading: false,
              playerCount: 0,
              maxPlayers: 0,
              playerSample: [],
              latency: 0,
              isPingDisabled: false,
              isLoadingPlayers: true,
            })
          },
        }
      },
      {
        name: 'minecraft-ping-storage',
        // Only persist these fields
        partialize: (state) => ({
          pingMethod: state.pingMethod,
          multicraftInterval: state.multicraftInterval,
        }),
      }
    ),
    { name: 'minecraft-ping-store' }
  )
)
