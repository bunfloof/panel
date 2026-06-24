'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Anser from 'anser'
import { ChevronRight, X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore } from '@/stores/serverStore'

interface Props {
  serverId: string
  onClose: () => void
}

export default function TerminalPanel({ serverId, onClose }: Props) {
  const isConnected = useServerStore((s) => s.isConnected)
  const status = useServerStore((s) => s.status)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )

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
      consoleLines.map((line) =>
        Anser.ansiToHtml(line, { use_classes: false })
      ),
    [consoleLines]
  )

  const disabled = !isConnected || !!isNodeUnderMaintenance

  return (
    <div className="flex h-full flex-col bg-[#1e1e1e]">
      {/* Header */}
      <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#2b2b2b] bg-[#252526] px-3">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-300">
            Terminal
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-green-500' : 'bg-zinc-600'
              }`}
            />
            {isConnected ? status ?? 'connected' : 'connecting…'}
          </span>
        </div>
        <button
          onClick={onClose}
          title="Close panel"
          className="flex h-5 w-5 items-center justify-center rounded-sm text-zinc-400 hover:bg-white/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Output */}
      <div
        ref={scrollRef}
        onScroll={() => {
          const el = scrollRef.current
          if (!el) return
          setAtBottom(el.scrollTop + el.clientHeight >= el.scrollHeight - 24)
        }}
        className="min-h-0 flex-1 overflow-auto px-3 py-1 font-mono text-[12px] leading-[1.35] text-zinc-200"
        style={{
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
        onClick={() => inputRef.current?.focus()}
      >
        {html.length === 0 ? (
          <div className="text-zinc-600">Waiting for console output…</div>
        ) : (
          html.map((h, i) => (
            <div key={i} dangerouslySetInnerHTML={{ __html: h }} />
          ))
        )}
      </div>

      {/* Input */}
      <div className="flex h-[28px] shrink-0 items-center gap-1 border-t border-[#2b2b2b] bg-[#1e1e1e] px-3">
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-green-500" />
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
          placeholder={
            disabled ? 'Console unavailable' : 'Type a command without the /'
          }
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="h-full flex-1 bg-transparent font-mono text-[12px] text-zinc-100 outline-none placeholder:text-zinc-600 disabled:opacity-50"
        />
      </div>
    </div>
  )
}
