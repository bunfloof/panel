'use client'

import { useCallback, useEffect, useRef, useState, memo } from 'react'
import Anser from 'anser'
import { ArrowDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import type { PowerAction } from '@/stores/serverStore'

// High-contrast theme — locked to pure black bg + pure white text. Pulled
// from the project's existing "high-contrast" console theme so brightness /
// ANSI mapping stays consistent with the main console.
const THEME = {
  background: '#000000',
  foreground: '#ffffff',
  comment: '#888888',
  border: '#444444',
  buttonBg: '#222222',
  buttonHover: '#444444',
  black: '#000000',
  red: '#ff0000',
  green: '#00ff00',
  yellow: '#ffff00',
  blue: '#0080ff',
  magenta: '#ff00ff',
  cyan: '#00ffff',
  white: '#ffffff',
  brightBlack: '#888888',
  brightRed: '#ff5555',
  brightGreen: '#55ff55',
  brightYellow: '#ffff55',
  brightBlue: '#55aaff',
  brightMagenta: '#ff55ff',
  brightCyan: '#55ffff',
  brightWhite: '#ffffff',
} as const

type ThemeKey = keyof typeof THEME

const ANSI_COLOR_MAP: Record<string, ThemeKey> = {
  'ansi-black': 'black',
  'ansi-red': 'red',
  'ansi-green': 'green',
  'ansi-yellow': 'yellow',
  'ansi-blue': 'blue',
  'ansi-magenta': 'magenta',
  'ansi-cyan': 'cyan',
  'ansi-white': 'white',
  'ansi-bright-black': 'brightBlack',
  'ansi-bright-red': 'brightRed',
  'ansi-bright-green': 'brightGreen',
  'ansi-bright-yellow': 'brightYellow',
  'ansi-bright-blue': 'brightBlue',
  'ansi-bright-magenta': 'brightMagenta',
  'ansi-bright-cyan': 'brightCyan',
  'ansi-bright-white': 'brightWhite',
}

function ansiColorStyle(
  colorName: string,
  isBg = false
): React.CSSProperties {
  const key = ANSI_COLOR_MAP[colorName]
  if (!key) return {}
  return isBg ? { backgroundColor: THEME[key] } : { color: THEME[key] }
}

const ConsoleLine = memo(({ line }: { line: string }) => {
  try {
    const parts = Anser.ansiToJson(line, {
      use_classes: true,
      remove_empty: true,
    })

    return (
      <div style={{ padding: 0, margin: 0 }}>
        {parts.map((part, i) => {
          const style: React.CSSProperties = {}
          if (part.fg) Object.assign(style, ansiColorStyle(part.fg, false))
          if (part.bg) Object.assign(style, ansiColorStyle(part.bg, true))
          if (part.decoration === 'bold') style.fontWeight = 'bold'
          if (part.decoration === 'italic') style.fontStyle = 'italic'
          if (part.decoration === 'underline') style.textDecoration = 'underline'
          if (part.decorations?.length) {
            part.decorations.forEach((d: string) => {
              if (d === 'bold') style.fontWeight = 'bold'
              else if (d === 'italic') style.fontStyle = 'italic'
              else if (d === 'underline') style.textDecoration = 'underline'
            })
          }
          return (
            <span key={i} style={style}>
              {part.content}
            </span>
          )
        })}
      </div>
    )
  } catch {
    return <div style={{ color: THEME.foreground }}>{line}</div>
  }
})
ConsoleLine.displayName = 'ConsoleLine'

export interface MiniConsoleProps {
  /** Console body height. Defaults to 320px. */
  height?: number | string
  /** Show inline power controls below the output. */
  showPowerControls?: boolean
  /**
   * Hook invoked before any power action fires. Use this to e.g. PATCH
   * the startup command. If it throws, the power action is aborted.
   */
  onBeforePowerAction?: (action: PowerAction) => Promise<void> | void
  /**
   * Optional content rendered on the left side of the power control bar
   * — e.g. a label that hints at what startup command will run.
   */
  powerControlsLeft?: React.ReactNode
  /** Optional className applied to the outer wrapper. */
  className?: string
}

/**
 * A stripped-down, read-only console embedded inside utility pages. It
 * uses the same `useConsoleStore` as the main console (so it shows the
 * exact same live output) but drops zoom, themes, settings, popout,
 * URL linkification, fullscreen, and the command input. Optional
 * embedded power controls let the page coordinate startup-command
 * patches before each power action.
 */
export default function MiniConsole({
  height = 320,
  showPowerControls = false,
  onBeforePowerAction,
  powerControlsLeft,
  className,
}: MiniConsoleProps) {
  const consoleLines = useConsoleStore((s) => s.consoleLines)
  const isConnected = useServerStore((s) => s.isConnected)
  const status = useServerStore((s) => s.status)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )
  const { sendPowerAction } = useWebSocketStore()

  const scrollRef = useRef<HTMLDivElement>(null)
  const [isAtBottom, setIsAtBottom] = useState(true)
  const shouldAutoScrollRef = useRef(true)
  const [pendingAction, setPendingAction] = useState<PowerAction | null>(null)

  const scrollToBottom = useCallback(() => {
    if (!scrollRef.current) return
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight
          setIsAtBottom(true)
          shouldAutoScrollRef.current = true
        }
      })
    })
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 20
    setIsAtBottom(atBottom)
    shouldAutoScrollRef.current = atBottom
  }, [])

  useEffect(() => {
    if (shouldAutoScrollRef.current) scrollToBottom()
  }, [consoleLines.length, scrollToBottom])

  const triggerPowerAction = useCallback(
    async (action: PowerAction) => {
      setPendingAction(action)
      try {
        if (onBeforePowerAction) {
          await onBeforePowerAction(action)
        }
        sendPowerAction(action)
      } catch (err) {
        console.error('[transfer console] power action failed:', err)
      } finally {
        // Brief delay so the spinner stays visible long enough to read.
        setTimeout(() => setPendingAction(null), 600)
      }
    },
    [onBeforePowerAction, sendPowerAction]
  )

  const heightStyle = typeof height === 'number' ? `${height}px` : height
  const killable = status === 'stopping'
  const disablePower = !isConnected || !!isNodeUnderMaintenance

  return (
    <div
      className={`relative rounded-lg border overflow-hidden ${className ?? ''}`}
      style={{ backgroundColor: THEME.background, borderColor: THEME.border }}
    >
      <style>{`
        .mini-console-scroll::-webkit-scrollbar { width: 8px; height: 8px; background: transparent; }
        .mini-console-scroll::-webkit-scrollbar-thumb {
          border-radius: 4px;
          box-shadow: inset 0 0 0 1px ${THEME.border}, inset 0 0 0 4px ${THEME.brightBlack};
        }
        .mini-console-scroll::-webkit-scrollbar-thumb:hover {
          box-shadow: inset 0 0 0 1px ${THEME.brightBlack}, inset 0 0 0 4px ${THEME.border};
        }
      `}</style>

      <div className="relative">
        {!isConnected && (
          <div
            className="absolute inset-0 flex items-center justify-center z-10"
            style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          >
            <Spinner size="md" className="text-gray-300" />
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="mini-console-scroll overflow-y-auto overflow-x-hidden p-3"
          style={{
            height: heightStyle,
            backgroundColor: THEME.background,
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
            fontSize: '13px',
            lineHeight: 1.4,
            color: THEME.foreground,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {consoleLines.length === 0 ? (
            <div style={{ color: THEME.comment }}>
              Waiting for console output...
            </div>
          ) : (
            consoleLines.map((line, i) => <ConsoleLine key={i} line={line} />)
          )}
        </div>

        {!isAtBottom && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={scrollToBottom}
            className="absolute bottom-3 right-3 h-7 w-7 p-0 shadow-lg z-20"
            style={{
              backgroundColor: THEME.buttonBg,
              borderColor: THEME.border,
              color: THEME.foreground,
            }}
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {showPowerControls && (
        <div
          className="border-t flex items-center justify-between gap-2 p-2"
          style={{
            borderTopColor: THEME.border,
            backgroundColor: THEME.background,
          }}
        >
          <div
            className="flex items-center gap-2 px-1 text-xs font-mono"
            style={{ color: THEME.comment }}
          >
            {powerControlsLeft ?? null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="default"
              disabled={
                disablePower ||
                status !== 'offline' ||
                pendingAction !== null
              }
              onClick={() => triggerPowerAction('start')}
            >
              {pendingAction === 'start' ? (
                <Spinner size="sm" className="mr-2" />
              ) : null}
              Start
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={
                disablePower || status === 'offline' || pendingAction !== null
              }
              onClick={() => triggerPowerAction(killable ? 'kill' : 'stop')}
            >
              {pendingAction === 'stop' || pendingAction === 'kill' ? (
                <Spinner size="sm" className="mr-2" />
              ) : null}
              {killable ? 'Kill' : 'Stop'}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
