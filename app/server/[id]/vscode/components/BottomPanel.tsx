'use client'

import React, { useEffect, useState } from 'react'
import { VscPlay, VscDebugStop, VscRefresh, VscRemove, VscAdd, VscClose } from 'react-icons/vsc'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import TerminalBody from './TerminalPanel'
import PortsPanel from './PortsPanel'

interface Props {
  serverId: string
  onClose: () => void
}

type Tab = 'terminal' | 'ports'

export default function BottomPanel({ serverId, onClose }: Props) {
  const isConnected = useServerStore((s) => s.isConnected)
  const status = useServerStore((s) => s.status)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )
  const sendPowerAction = useWebSocketStore((s) => s.sendPowerAction)
  const fontSize = useVscodeSettings((s) => s.terminalFontSize)
  const setSetting = useVscodeSettings((s) => s.set)

  const [tab, setTab] = useState<Tab>('terminal')
  const [stopRequested, setStopRequested] = useState(false)

  useEffect(() => {
    if (status === 'offline' || status == null) setStopRequested(false)
  }, [status])

  const disabled = !isConnected || !!isNodeUnderMaintenance
  const offline = status === 'offline' || status == null
  const running = status === 'running'
  const killMode = stopRequested || status === 'stopping'

  // Status dot reflects the server state (not the websocket).
  const statusColor =
    status === 'running'
      ? 'bg-green-500'
      : status === 'starting' || status === 'stopping' || status === 'restoring_backup'
      ? 'bg-amber-400'
      : 'bg-red-500'

  const onStopOrKill = () => {
    if (killMode) sendPowerAction('kill')
    else {
      sendPowerAction('stop')
      setStopRequested(true)
    }
  }

  return (
    <div className="flex h-full flex-col bg-[var(--vsc-bg)]">
      {/* Header: tabs (left) + actions (right) — seamless with the body bg */}
      <div className="flex h-[28px] shrink-0 items-center justify-between bg-[var(--vsc-bg)] px-2">
        <div className="flex h-full items-center gap-3 pl-1">
          <PanelTab label="Terminal" active={tab === 'terminal'} onClick={() => setTab('terminal')} />
          <PanelTab label="Ports" active={tab === 'ports'} onClick={() => setTab('ports')} />
          {tab === 'terminal' && (
            <span className="flex items-center gap-1.5 text-[11px] text-[var(--vsc-fg-muted)]">
              <span className={`h-2 w-2 rounded-full ${statusColor}`} />
              {status ?? 'offline'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {tab === 'terminal' && (
            <>
              <IconBtn title="Start" disabled={disabled || running} onClick={() => sendPowerAction('start')}>
                <VscPlay className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn title="Restart" disabled={disabled || offline} onClick={() => sendPowerAction('restart')}>
                <VscRefresh className="h-3.5 w-3.5" />
              </IconBtn>
              <IconBtn title={killMode ? 'Kill' : 'Stop'} disabled={disabled || offline} onClick={onStopOrKill}>
                <VscDebugStop className="h-3.5 w-3.5" />
              </IconBtn>
              <div className="mx-1 h-4 w-px bg-[var(--vsc-border)]" />
              <IconBtn
                title="Decrease font size"
                disabled={fontSize <= 8}
                onClick={() => setSetting('terminalFontSize', fontSize - 1)}
              >
                <VscRemove className="h-3.5 w-3.5" />
              </IconBtn>
              <span className="w-5 text-center text-[11px] text-[var(--vsc-fg-muted)]">
                {fontSize}
              </span>
              <IconBtn
                title="Increase font size"
                disabled={fontSize >= 28}
                onClick={() => setSetting('terminalFontSize', fontSize + 1)}
              >
                <VscAdd className="h-3.5 w-3.5" />
              </IconBtn>
              <div className="mx-1 h-4 w-px bg-[var(--vsc-border)]" />
            </>
          )}
          <IconBtn title="Close panel" onClick={onClose}>
            <VscClose className="h-3.5 w-3.5" />
          </IconBtn>
        </div>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1">
        {tab === 'terminal' ? (
          <TerminalBody serverId={serverId} />
        ) : (
          <PortsPanel serverId={serverId} />
        )}
      </div>
    </div>
  )
}

function PanelTab({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex h-full cursor-pointer items-center text-[11px] font-medium uppercase tracking-wide ${
        active ? 'text-[var(--vsc-fg)]' : 'text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'
      }`}
    >
      {label}
      {active && (
        <span className="absolute inset-x-0 bottom-0 h-[1px] bg-[var(--vsc-accent)]" />
      )}
    </button>
  )
}

function IconBtn({
  title,
  disabled,
  onClick,
  children,
}: {
  title: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)] disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  )
}
