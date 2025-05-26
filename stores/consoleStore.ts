import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { SocketEvent, SocketRequest, useWebSocketStore } from './websocketStore'

interface ConsoleState {
  // Console state
  command: string
  commandHistory: string[]
  historyIndex: number
  pendingLines: string[]
  terminalReady: boolean
  logsRequested: boolean

  // Terminal instance
  terminal: any | null

  // Actions
  setCommand: (command: string) => void
  addToHistory: (command: string) => void
  navigateHistory: (direction: 'up' | 'down') => void
  writeToTerminal: (line: string) => void
  flushPendingLines: () => void
  setTerminal: (terminal: any) => void
  setTerminalReady: (ready: boolean) => void
  setLogsRequested: (requested: boolean) => void
  requestLogs: () => void
  setupEventHandlers: () => () => void
  sendCommand: () => void
  reset: () => void
}

export const useConsoleStore = create<ConsoleState>()(
  devtools(
    (set, get) => ({
      // Initial state
      command: '',
      commandHistory: [],
      historyIndex: -1,
      pendingLines: [],
      terminalReady: false,
      logsRequested: false,
      terminal: null,

      // Actions
      setCommand: (command: string) => set({ command }),

      addToHistory: (command: string) => {
        if (!command) return

        set((state) => ({
          commandHistory: [command, ...state.commandHistory].slice(0, 32),
          historyIndex: -1,
        }))
      },

      navigateHistory: (direction: 'up' | 'down') => {
        set((state) => {
          const { commandHistory, historyIndex } = state

          if (direction === 'up') {
            const newIndex = Math.min(
              historyIndex + 1,
              commandHistory.length - 1
            )
            return {
              historyIndex: newIndex,
              command: newIndex >= 0 ? commandHistory[newIndex] : '',
            }
          } else {
            const newIndex = Math.max(historyIndex - 1, -1)
            return {
              historyIndex: newIndex,
              command: newIndex >= 0 ? commandHistory[newIndex] : '',
            }
          }
        })
      },

      writeToTerminal: (line: string) => {
        // Begin text replacement section
        // Replace the pterodactyl prompt with bun prompt (yellow to cyan)
        // Remove this section if you don't like it
        // Begin text replacement section
        // Replace specific complete log lines first (these take precedence)
        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m Checking server disk space usage, this could take a few seconds\.\.\.\u001b\[0m/g,
          '\u001b[1m\u001b[96m[Bun The Furry]:\u001b[39m\u001b[92m Đang kiểm tra storage của máy chủ...\u001b[0m'
        )

        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m Updating process configuration files\.\.\.\u001b\[0m/g,
          '\u001b[1m\u001b[96m[Bun The Furry]:\u001b[39m\u001b[92m Đang cập configuration files...\u001b[0m'
        )

        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m Pulling Docker container image, this could take a few minutes to complete\.\.\.\u001b\[0m/g,
          '\u001b[1m\u001b[96m[Bun The Furry]:\u001b[39m\u001b[92m Đang kéo docker image...\u001b[0m'
        )

        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m Ensuring file permissions are set correctly, this could take a few seconds\.\.\.\u001b\[0m/g,
          '\u001b[1m\u001b[96m[Bun The Furry]:\u001b[39m\u001b[92m Đảm bảo file permissions được thiết lập đúng...\u001b[0m'
        )

        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m Finished pulling Docker container image\u001b\[0m/g,
          '\u001b[1m\u001b[96m[Bun The Furry]:\u001b[39m\u001b[92m Kéo xong docker image 😊\u001b[0m'
        )

        // General fallback replacement for any other [Pterodactyl Daemon] messages (comes last)
        line = line.replace(
          /\u001b\[33m\u001b\[1m\[Pterodactyl Daemon\]:\u001b\[39m/g,
          '\u001b[1m\u001b[96m[Bun]:\u001b[39m\u001b[92m'
        )

        // Your existing replacement
        line = line.replace(
          /\u001b\[1m\u001b\[33mcontainer@pterodactyl~/g,
          '\u001b[1m\u001b[96mcontainer@bun:'
        )
        // End text replacement section

        const terminal = get().terminal
        if (terminal) {
          terminal.writeln(line)
        } else {
          set((state) => ({
            pendingLines: [...state.pendingLines, line],
          }))
        }
      },

      flushPendingLines: () => {
        const terminal = get().terminal
        const pendingLines = get().pendingLines

        if (terminal && pendingLines.length > 0) {
          pendingLines.forEach((line) => terminal.writeln(line))
          set({ pendingLines: [] })
        }
      },

      setTerminal: (terminal: any) => {
        set({ terminal })

        // Flush any pending lines to the terminal
        if (terminal) {
          get().flushPendingLines()
        }
      },

      setTerminalReady: (ready: boolean) => set({ terminalReady: ready }),

      setLogsRequested: (requested: boolean) =>
        set({ logsRequested: requested }),

      requestLogs: () => {
        // Don't check logsRequested flag anymore - we'll control this from the page component
        const { connected, sendRequest } = useWebSocketStore.getState()
        if (connected) {
          console.log('[DEBUG] Requesting logs from server')
          sendRequest(SocketRequest.SEND_LOGS, [])
          set({ logsRequested: true })
        } else {
          console.log('[DEBUG] Cannot request logs - not connected')
        }
      },

      setupEventHandlers: () => {
        // Begin text replacement section
        // Original: '\u001b[1m\u001b[33mcontainer@pterodactyl~ \u001b[0m'
        // Remove this comment block if you don't like it
        const TERMINAL_PRELUDE = '\u001b[1m\u001b[96mcontainer@bun~ \u001b[0m'
        // End text replacement section

        // Event handlers
        const handleConsoleOutput = (args: any) => {
          if (Array.isArray(args)) {
            args.forEach((line: string) => {
              if (!line) return
              var processed =
                line.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
              get().writeToTerminal(processed)
            })
          } else if (typeof args === 'string') {
            const processed =
              args.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
            get().writeToTerminal(processed)
          }
        }

        const handleDaemonMessage = (args: any) => {
          if (!args || !args[0]) return
          const processed =
            TERMINAL_PRELUDE +
            args[0].replace(/(?:\r\n|\r|\n)$/im, '') +
            '\u001b[0m'
          get().writeToTerminal(processed)
        }

        const handleDaemonError = (args: any) => {
          if (!args || !args[0]) return
          const processed =
            TERMINAL_PRELUDE +
            '\u001b[1m\u001b[41m' +
            args[0].replace(/(?:\r\n|\r|\n)$/im, '') +
            '\u001b[0m'
          get().writeToTerminal(processed)
        }

        const handleStatusChange = (status: any) => {
          if (!status) return
          get().writeToTerminal(
            TERMINAL_PRELUDE + 'Server detected as ' + status + '...\u001b[0m'
          )
        }

        // Register listeners
        const { addListener, removeListener } = useWebSocketStore.getState()

        console.log('[DEBUG] Setting up console event listeners')
        addListener(SocketEvent.CONSOLE_OUTPUT, handleConsoleOutput)
        addListener(SocketEvent.INSTALL_OUTPUT, handleConsoleOutput)
        addListener(SocketEvent.TRANSFER_LOGS, handleConsoleOutput)
        addListener(SocketEvent.DAEMON_MESSAGE, handleDaemonMessage)
        addListener(SocketEvent.DAEMON_ERROR, handleDaemonError)
        addListener(SocketEvent.STATUS, handleStatusChange)

        // Return cleanup function
        return () => {
          console.log('[DEBUG] Cleaning up console event listeners')
          removeListener(SocketEvent.CONSOLE_OUTPUT, handleConsoleOutput)
          removeListener(SocketEvent.INSTALL_OUTPUT, handleConsoleOutput)
          removeListener(SocketEvent.TRANSFER_LOGS, handleConsoleOutput)
          removeListener(SocketEvent.DAEMON_MESSAGE, handleDaemonMessage)
          removeListener(SocketEvent.DAEMON_ERROR, handleDaemonError)
          removeListener(SocketEvent.STATUS, handleStatusChange)
        }
      },

      sendCommand: () => {
        const command = get().command
        if (!command) return

        // Add to history
        get().addToHistory(command)

        // Send the command
        const { sendCommand } = useWebSocketStore.getState()
        sendCommand(command)

        // Clear the input
        set({ command: '' })
      },

      reset: () =>
        set({
          command: '',
          commandHistory: [],
          historyIndex: -1,
          pendingLines: [],
          terminalReady: false,
          logsRequested: false,
          terminal: null,
        }),
    }),
    { name: 'console-store' }
  )
)
