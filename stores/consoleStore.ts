import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { SocketEvent, SocketRequest, useWebSocketStore } from './websocketStore'

// Constants
const COMMAND_HISTORY_LIMIT = 200

// Helper functions for localStorage persistence
const getHistoryKey = (serverId: string) => `${serverId}:command_history`

const loadHistoryFromStorage = (serverId: string): string[] => {
  if (typeof window === 'undefined') return []
  try {
    const key = getHistoryKey(serverId)
    const stored = localStorage.getItem(key)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) {
        return parsed.slice(0, COMMAND_HISTORY_LIMIT)
      }
    }
  } catch (e) {
    console.warn('Failed to load command history from localStorage:', e)
  }
  return []
}

const saveHistoryToStorage = (serverId: string, history: string[]) => {
  if (typeof window === 'undefined') return
  try {
    const key = getHistoryKey(serverId)
    localStorage.setItem(
      key,
      JSON.stringify(history.slice(0, COMMAND_HISTORY_LIMIT))
    )
  } catch (e) {
    console.warn('Failed to save command history to localStorage:', e)
  }
}

interface ConsoleState {
  // Console state
  command: string
  commandHistory: string[]
  historyIndex: number
  consoleLines: string[]
  logsRequested: boolean
  serverId: string | null

  // Actions
  setCommand: (command: string) => void
  setServerId: (serverId: string) => void
  addToHistory: (command: string) => void
  navigateHistory: (direction: 'up' | 'down') => void
  addConsoleLine: (line: string) => void
  addConsoleLines: (lines: string[]) => void
  setLogsRequested: (requested: boolean) => void
  requestLogs: () => void
  setupEventHandlers: () => () => void
  sendCommand: () => void
  reset: () => void
}

// Batch console line updates to prevent performance issues
let batchedLines: string[] = []
let batchTimeout: NodeJS.Timeout | null = null

function flushBatch(addConsoleLines: (lines: string[]) => void) {
  if (batchedLines.length > 0) {
    addConsoleLines([...batchedLines])
    batchedLines = []
  }
  batchTimeout = null
}

function batchAddLine(
  line: string,
  addConsoleLines: (lines: string[]) => void
) {
  batchedLines.push(line)

  // Clear existing timeout
  if (batchTimeout) {
    clearTimeout(batchTimeout)
  }

  // Flush immediately if batch is getting large (100+ lines)
  if (batchedLines.length >= 100) {
    flushBatch(addConsoleLines)
    return
  }

  // Otherwise, flush after a short delay (16ms = ~1 frame)
  batchTimeout = setTimeout(() => {
    flushBatch(addConsoleLines)
  }, 16)
}

// Track last log request time to prevent duplicates
let lastLogRequestTime = 0

// Track last status to prevent duplicate status messages
let lastKnownStatus: string | null = null

export const useConsoleStore = create<ConsoleState>()(
  devtools(
    (set, get) => ({
      // Initial state
      command: '',
      commandHistory: [],
      historyIndex: -1,
      consoleLines: [],
      logsRequested: false,
      serverId: null,

      // Actions
      setCommand: (command: string) => set({ command }),

      setServerId: (serverId: string) => {
        // Always load history from localStorage to ensure we have the latest
        // This handles cases where user navigates away and back without full page refresh
        const history = loadHistoryFromStorage(serverId)
        set({
          serverId,
          commandHistory: history,
          historyIndex: -1,
        })
      },

      addToHistory: (command: string) => {
        if (!command) return

        const serverId = get().serverId
        set((state) => {
          const newHistory = [command, ...state.commandHistory].slice(
            0,
            COMMAND_HISTORY_LIMIT
          )
          // Persist to localStorage if we have a server ID
          if (serverId) {
            saveHistoryToStorage(serverId, newHistory)
          }
          return {
            commandHistory: newHistory,
            historyIndex: -1,
          }
        })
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

      addConsoleLine: (line: string) => {
        set((state) => {
          const newLines = [...state.consoleLines, line]
          // Keep last 1000 lines to prevent memory issues
          return {
            consoleLines: newLines.slice(-1000),
          }
        })
      },

      addConsoleLines: (lines: string[]) => {
        set((state) => {
          const newLines = [...state.consoleLines, ...lines]
          // Keep last 1000 lines to prevent memory issues
          return {
            consoleLines: newLines.slice(-1000),
          }
        })
      },

      setLogsRequested: (requested: boolean) =>
        set({ logsRequested: requested }),

      requestLogs: () => {
        const { connected, sendRequest } = useWebSocketStore.getState()
        if (!connected) {
          console.log('[DEBUG] Cannot request logs - not connected')
          return
        }

        // Prevent duplicate requests within 2 seconds
        const now = Date.now()
        if (now - lastLogRequestTime < 2000) {
          console.log(
            '[DEBUG] Skipping log request - too soon since last request'
          )
          return
        }

        console.log('[DEBUG] Requesting logs from server')
        lastLogRequestTime = now
        sendRequest(SocketRequest.SEND_LOGS, [])
        set({ logsRequested: true })
      },

      setupEventHandlers: () => {
        // Process console line to handle carriage returns and escape sequences
        const processConsoleLine = (line: string): string => {
          // Handle carriage returns - only keep what comes after the last \r
          // This removes progress indicators like ">....\r"
          const parts = line.split('\r')
          line = parts[parts.length - 1]

          // Remove ANSI "erase in line" sequences (\u001b[K, \u001b[0K, \u001b[1K, \u001b[2K)
          // These are used to clear parts of the line in terminals
          line = line.replace(/\u001b\[[0-2]?K/g, '')

          // Remove trailing newlines and add ANSI reset at the end
          return line.replace(/(?:\r\n|\r|\n)$/im, '') + '\u001b[0m'
        }

        // Event handlers (using batching for performance)
        const handleConsoleOutput = (args: any) => {
          if (Array.isArray(args)) {
            args.forEach((line: string) => {
              if (!line) return
              const processed = processConsoleLine(line)
              // Only add non-empty lines after processing
              if (processed.trim()) {
                batchAddLine(processed, get().addConsoleLines)
              }
            })
          } else if (typeof args === 'string') {
            const processed = processConsoleLine(args)
            if (processed.trim()) {
              batchAddLine(processed, get().addConsoleLines)
            }
          }
        }

        const handleDaemonMessage = (args: any) => {
          if (!args || !args[0]) return
          const processed = processConsoleLine(args[0])
          if (processed.trim()) {
            batchAddLine(processed, get().addConsoleLines)
          }
        }

        const handleDaemonError = (args: any) => {
          if (!args || !args[0]) return
          const processed =
            '\u001b[1m\u001b[41m' +
            processConsoleLine(args[0]).replace(/\u001b\[0m$/, '') +
            '\u001b[0m'
          batchAddLine(processed, get().addConsoleLines)
        }

        const handleStatusChange = (status: any) => {
          if (!status) return

          // Only print status message if the status actually changed
          // This prevents spam when token is refreshed (auth triggers status event)
          if (status === lastKnownStatus) {
            console.log('[DEBUG] Skipping duplicate status message:', status)
            return
          }

          lastKnownStatus = status
          batchAddLine(
            'Server marked as ' + status + '...\u001b[0m',
            get().addConsoleLines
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

          // Flush any pending batched lines
          if (batchTimeout) {
            clearTimeout(batchTimeout)
            flushBatch(get().addConsoleLines)
          }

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

      reset: () => {
        // Reset the last known status tracker when console is reset
        lastKnownStatus = null
        // Note: We intentionally DON'T reset commandHistory and serverId here
        // because command history is persisted in localStorage and should survive
        // console resets. The setServerId function will load the correct history
        // when switching servers.
        set({
          command: '',
          historyIndex: -1,
          consoleLines: [],
          logsRequested: false,
        })
      },
    }),
    { name: 'console-store' }
  )
)
