'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Anser from 'anser'
import { VscChevronRight } from 'react-icons/vsc'
import { useShallow } from 'zustand/react/shallow'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore } from '@/stores/serverStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'

interface Props {
  serverId: string
}

/** Terminal body (output + command input). The header lives in BottomPanel. */
export default function TerminalBody({ serverId }: Props) {
  const isConnected = useServerStore((s) => s.isConnected)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )
  const fontSize = useVscodeSettings((s) => s.terminalFontSize)

  const {
    consoleLines,
    command,
    setCommand,
    sendCommand,
    navigateHistory,
    setServerId,
  } = useConsoleStore(
    useShallow((s) => ({
      consoleLines: s.consoleLines,
      command: s.command,
      setCommand: s.setCommand,
      sendCommand: s.sendCommand,
      navigateHistory: s.navigateHistory,
      setServerId: s.setServerId,
    }))
  )

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [atBottom, setAtBottom] = useState(true)

  useEffect(() => {
    if (serverId) setServerId(serverId)
  }, [serverId, setServerId])

  useEffect(() => {
    if (atBottom && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [consoleLines.length, atBottom])

  const html = useMemo(
    () =>
      // Escape HTML first so chat like `<username>` isn't parsed as a tag and
      // dropped (ANSI escape codes contain no <>&, so this is safe to do first).
      consoleLines.map((line) =>
        Anser.ansiToHtml(Anser.escapeForHtml(line), { use_classes: false })
      ),
    [consoleLines]
  )

  const disabled = !isConnected || !!isNodeUnderMaintenance

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--vsc-bg)]">
      <div
        ref={scrollRef}
        onScroll={() => {
          const el = scrollRef.current
          if (!el) return
          setAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 24)
        }}
        className="vsc-scroll min-h-0 flex-1 overflow-auto px-3 py-1 text-[var(--vsc-fg)]"
        style={{
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          fontSize,
          lineHeight: 1.35,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
        onClick={() => inputRef.current?.focus()}
      >
        {html.length === 0 ? (
          <div className="text-[var(--vsc-fg-muted)]">
            Waiting for console output…
          </div>
        ) : (
          html.map((h, i) => <div key={i} dangerouslySetInnerHTML={{ __html: h }} />)
        )}
      </div>

      <div className="flex h-[28px] shrink-0 items-center gap-1 bg-[var(--vsc-bg)] px-3">
        <VscChevronRight className="h-3.5 w-3.5 shrink-0 text-green-500" />
        <input
          ref={inputRef}
          value={command}
          disabled={disabled}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              navigateHistory('up')
              e.preventDefault()
            } else if (e.key === 'ArrowDown') {
              navigateHistory('down')
              e.preventDefault()
            } else if (e.key === 'Enter' && command.length > 0) {
              sendCommand()
            }
          }}
          placeholder={disabled ? 'Console unavailable' : 'Type a command without the /'}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          style={{ fontSize }}
          className="h-full flex-1 bg-transparent font-mono text-[var(--vsc-fg)] outline-none placeholder:text-[var(--vsc-fg-muted)] disabled:opacity-50"
        />
      </div>
    </div>
  )
}
