import { useBorgTerminalStore } from '@/stores/borgTerminalStore'

// Module-level connection tracking (similar to websocketStore.ts pattern)
let activeConnection = false
let shouldReconnect = true
let reconnectTimeout: NodeJS.Timeout | null = null
let currentServerInfo: {
  serverUuid: string
  serverIp: string
  userToken: string
} | null = null

class BorgWebSocketManager {
  private static instance: BorgWebSocketManager
  private ws: WebSocket | null = null
  private keepAliveInterval: NodeJS.Timeout | null = null

  static getInstance(): BorgWebSocketManager {
    if (!BorgWebSocketManager.instance) {
      BorgWebSocketManager.instance = new BorgWebSocketManager()
    }
    return BorgWebSocketManager.instance
  }

  connect(serverUuid: string, serverIp: string, userToken: string) {
    const connectionKey = `${serverUuid}-${userToken}`

    console.log('[BORG] Connect called with server:', serverUuid)

    // Prevent duplicate connections
    if (activeConnection) {
      console.log('[BORG] Skipping connection - already active')
      // If already connected to the same server, just update connection state
      if (
        this.ws?.readyState === WebSocket.OPEN &&
        currentServerInfo?.serverUuid === serverUuid
      ) {
        useBorgTerminalStore.getState().setConnectionState('connected')
      }
      return
    }

    activeConnection = true
    shouldReconnect = true

    // Store server info for reconnection
    currentServerInfo = { serverUuid, serverIp, userToken }

    // Close any existing connection
    if (this.ws) {
      console.log('[BORG] Closing existing socket connection')
      this.ws.close()
      this.ws = null
      useBorgTerminalStore.getState().setConnectionState('disconnected')
    }

    this.createConnection(serverUuid, serverIp, userToken)
  }

  private createConnection(
    serverUuid: string,
    serverIp: string,
    userToken: string
  ) {
    try {
      console.log('[BORG] Creating new borg console WebSocket connection')

      if (!shouldReconnect) {
        console.log('[BORG] Connection cancelled - reconnect disabled')
        activeConnection = false
        return
      }

      // Set connecting state immediately
      useBorgTerminalStore.getState().setConnectionState('connecting')

      const wsUrl = `wss://${serverIp}:3041/live-limited/${serverUuid}?token=${userToken}`
      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        console.log('[BORG] WebSocket connected')
        useBorgTerminalStore.getState().setConnectionState('connected')

        // Send initial keepalive and set up interval
        this.ws?.send('keepalive')
        this.keepAliveInterval = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send('keepalive')
          }
        }, 30000)
      }

      this.ws.onmessage = (event) => {
        const message = event.data

        // Filter out system messages - don't add them to console output
        const systemMessages = [
          'Connected to borg console',
          'Disconnected from borg console',
          'WebSocket error occurred',
          'Failed to connect to borg console',
        ]

        const isSystemMessage = systemMessages.some((sysMsg) =>
          message.includes(sysMsg)
        )

        if (!isSystemMessage) {
          const store = useBorgTerminalStore.getState()
          store.addConsoleOutput(message)

          // Auto-scroll if enabled
          if (store.shouldAutoScroll) {
            setTimeout(() => {
              const scrollArea = document.querySelector(
                '[data-borg-console-scroll]'
              ) as HTMLDivElement
              if (scrollArea) {
                scrollArea.scrollTop = scrollArea.scrollHeight
              }
            }, 10)
          }
        }
      }

      this.ws.onclose = (event) => {
        console.log(
          '[BORG] Socket closed - code:',
          event.code,
          'reason:',
          event.reason
        )
        useBorgTerminalStore.getState().setConnectionState('disconnected')
        activeConnection = false

        if (this.keepAliveInterval) {
          clearInterval(this.keepAliveInterval)
          this.keepAliveInterval = null
        }

        // Clear any existing reconnect timeout
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout)
          reconnectTimeout = null
        }

        // Only reconnect if not explicitly disconnected and shouldReconnect is true
        if (shouldReconnect && event.code !== 1000) {
          console.log('[BORG] Scheduling reconnect in 5 seconds')
          reconnectTimeout = setTimeout(() => {
            if (shouldReconnect && currentServerInfo) {
              console.log('[BORG] Attempting reconnect')
              this.connect(
                currentServerInfo.serverUuid,
                currentServerInfo.serverIp,
                currentServerInfo.userToken
              )
            }
            reconnectTimeout = null
          }, 5000)
        }
      }

      this.ws.onerror = (error) => {
        console.error('[BORG] WebSocket error:', error)
        activeConnection = false
        // Don't add error messages to console output
      }
    } catch (error) {
      console.error('[BORG] Failed to create WebSocket:', error)
      useBorgTerminalStore.getState().setConnectionState('disconnected')
      activeConnection = false
    }
  }

  disconnect() {
    console.log('[BORG] Disconnecting WebSocket')
    shouldReconnect = false

    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout)
      reconnectTimeout = null
    }

    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval)
      this.keepAliveInterval = null
    }

    if (this.ws) {
      this.ws.close(1000) // Normal closure
      this.ws = null
    }

    // Clear connection state
    activeConnection = false
    currentServerInfo = null
    useBorgTerminalStore.getState().setConnectionState('disconnected')
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  getCurrentConnectionKey(): string | null {
    return currentServerInfo
      ? `${currentServerInfo.serverUuid}-${currentServerInfo.userToken}`
      : null
  }
}

export const borgWebSocketManager = BorgWebSocketManager.getInstance()
