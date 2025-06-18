import { useBorgTerminalStore } from '@/stores/borgTerminalStore'

class BorgWebSocketManager {
  private static instance: BorgWebSocketManager
  private ws: WebSocket | null = null
  private keepAliveInterval: NodeJS.Timeout | null = null
  private currentConnectionKey: string | null = null
  private reconnectTimeout: NodeJS.Timeout | null = null

  static getInstance(): BorgWebSocketManager {
    if (!BorgWebSocketManager.instance) {
      BorgWebSocketManager.instance = new BorgWebSocketManager()
    }
    return BorgWebSocketManager.instance
  }

  connect(serverUuid: string, serverIp: string, userToken: string) {
    const connectionKey = `${serverUuid}-${userToken}`

    // If already connected to the same server, do nothing
    if (
      this.ws?.readyState === WebSocket.OPEN &&
      this.currentConnectionKey === connectionKey
    ) {
      console.log('🔗 Already connected to borg console for this server')
      useBorgTerminalStore.getState().setIsConnected(true)
      return
    }

    // Disconnect from previous server if different
    if (this.currentConnectionKey !== connectionKey) {
      console.log('🔄 Switching borg console connection to new server')
      this.disconnect()
    }

    this.currentConnectionKey = connectionKey
    this.createConnection(serverUuid, serverIp, userToken)
  }

  private createConnection(
    serverUuid: string,
    serverIp: string,
    userToken: string
  ) {
    try {
      console.log('🚀 Creating new borg console WebSocket connection')

      const wsUrl = `wss://${serverIp}:3041/live/${serverUuid}?token=${userToken}`
      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        console.log('✅ Borg console WebSocket connected')
        const store = useBorgTerminalStore.getState()
        store.setIsConnected(true)
        store.addConsoleOutput(
          `[${new Date().toLocaleTimeString()}] Connected to borg console`
        )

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
        const store = useBorgTerminalStore.getState()
        store.addConsoleOutput(message)

        // Auto-scroll if enabled
        if (store.shouldAutoScroll) {
          // Trigger auto-scroll after a short delay to ensure DOM is updated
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

      this.ws.onclose = () => {
        console.log('❌ Borg console WebSocket disconnected')
        const store = useBorgTerminalStore.getState()
        store.setIsConnected(false)
        store.addConsoleOutput(
          `[${new Date().toLocaleTimeString()}] Disconnected from borg console`
        )

        if (this.keepAliveInterval) {
          clearInterval(this.keepAliveInterval)
          this.keepAliveInterval = null
        }

        // Auto-reconnect after 3 seconds
        this.reconnectTimeout = setTimeout(() => {
          if (this.currentConnectionKey) {
            const [serverUuid, userToken] = this.currentConnectionKey.split('-')
            // We need to store serverIp separately or get it from elsewhere
            // For now, let's not auto-reconnect to avoid issues
            console.log('🔄 Auto-reconnect scheduled (but not implemented yet)')
          }
        }, 3000)
      }

      this.ws.onerror = (error) => {
        console.error('❌ Borg console WebSocket error:', error)
        useBorgTerminalStore
          .getState()
          .addConsoleOutput(
            `[${new Date().toLocaleTimeString()}] WebSocket error occurred`
          )
      }
    } catch (error) {
      console.error('❌ Failed to create borg console WebSocket:', error)
      useBorgTerminalStore
        .getState()
        .addConsoleOutput(
          `[${new Date().toLocaleTimeString()}] Failed to connect to borg console`
        )
    }
  }

  disconnect() {
    console.log('🔌 Disconnecting borg console WebSocket')

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }

    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval)
      this.keepAliveInterval = null
    }

    if (this.ws) {
      this.ws.close()
      this.ws = null
    }

    this.currentConnectionKey = null
    useBorgTerminalStore.getState().setIsConnected(false)
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  getCurrentConnectionKey(): string | null {
    return this.currentConnectionKey
  }
}

export const borgWebSocketManager = BorgWebSocketManager.getInstance()
