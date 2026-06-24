'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { VscCopy, VscStarFull, VscRefresh, VscTrash, VscAdd, VscCheck, VscClose } from 'react-icons/vsc'
import {
  getServerAllocations,
  createServerAllocation,
  deleteServerAllocation,
  setPrimaryServerAllocation,
  setServerAllocationNotes,
} from '@/api/server/network'
import { Allocation } from '@/api/server/getServer'
import { httpErrorToHuman } from '@/api/http'
import { useServerStore } from '@/stores/serverStore'
import { vscError } from '../lib/toast'
import { Spinner } from '@/components/ui/spinner'

interface Props {
  serverId: string
}

export default function PortsPanel({ serverId }: Props) {
  const maxAllocations = useServerStore(
    (s) => s.server?.featureLimits?.allocations
  )
  const [allocations, setAllocations] = useState<Allocation[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [notesDraft, setNotesDraft] = useState('')

  const load = useCallback(() => {
    setLoading(true)
    getServerAllocations(serverId)
      .then(setAllocations)
      .catch((e) => {
        vscError(httpErrorToHuman(e))
        setAllocations([])
      })
      .finally(() => setLoading(false))
  }, [serverId])

  useEffect(() => {
    load()
  }, [load])

  const count = allocations?.length ?? 0
  const atLimit = maxAllocations != null && count >= maxAllocations

  const addAllocation = () => {
    setBusyId(-1)
    createServerAllocation(serverId)
      .then(() => load())
      .catch((e) => vscError(httpErrorToHuman(e)))
      .finally(() => setBusyId(null))
  }

  const makePrimary = (id: number) => {
    setBusyId(id)
    setPrimaryServerAllocation(serverId, id)
      .then(() => load())
      .catch((e) => vscError(httpErrorToHuman(e)))
      .finally(() => setBusyId(null))
  }

  const remove = (a: Allocation) => {
    if (!window.confirm(`Delete allocation ${a.alias || a.ip}:${a.port}?`)) return
    setBusyId(a.id)
    deleteServerAllocation(serverId, a.id)
      .then(() => load())
      .catch((e) => vscError(httpErrorToHuman(e)))
      .finally(() => setBusyId(null))
  }

  const saveNotes = (id: number) => {
    setBusyId(id)
    setServerAllocationNotes(serverId, id, notesDraft || null)
      .then(() => {
        setEditingId(null)
        load()
      })
      .catch((e) => vscError(httpErrorToHuman(e)))
      .finally(() => setBusyId(null))
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--vsc-bg)] text-[12px] text-[var(--vsc-fg)]">
      {/* Toolbar */}
      <div className="flex h-[28px] shrink-0 items-center justify-between px-3">
        <div className="flex items-center gap-3">
          <button
            onClick={addAllocation}
            disabled={atLimit || busyId === -1}
            title={atLimit ? 'Allocation limit reached' : 'Allocate a new port'}
            className="flex cursor-pointer items-center gap-1 rounded-[3px] bg-[var(--vsc-accent)] px-2 py-0.5 text-[12px] text-[var(--vsc-accent-fg)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <VscAdd className="h-3.5 w-3.5" />
            Allocate Port
          </button>
          <span className="text-[11px] text-[var(--vsc-fg-muted)]">
            {count}
            {maxAllocations != null ? ` / ${maxAllocations}` : ''} allocations
          </span>
        </div>
        <button
          onClick={load}
          title="Refresh"
          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)]"
        >
          <VscRefresh className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Table */}
      <div className="vsc-scroll min-h-0 flex-1 overflow-auto">
        {allocations === null ? (
          <div className="flex h-full items-center justify-center">
            <Spinner className="text-[var(--vsc-fg-muted)]" />
          </div>
        ) : allocations.length === 0 ? (
          <div className="px-3 py-3 text-[var(--vsc-fg-muted)]">
            No port allocations for this server.
          </div>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wide text-[var(--vsc-fg-muted)]">
                <th className="px-3 py-1 font-medium">Port</th>
                <th className="px-3 py-1 font-medium">Address</th>
                <th className="px-3 py-1 font-medium">Notes</th>
                <th className="w-20" />
              </tr>
            </thead>
            <tbody>
              {allocations.map((a) => {
                const host = a.alias || a.ip
                const address = `${host}:${a.port}`
                const editing = editingId === a.id
                const busy = busyId === a.id
                return (
                  <tr
                    key={a.id}
                    className="group border-t border-[var(--vsc-border)] hover:bg-[var(--vsc-hover)]"
                  >
                    <td className="px-3 py-0.5">
                      <button
                        onClick={() => !a.isDefault && makePrimary(a.id)}
                        disabled={a.isDefault || busy}
                        title={a.isDefault ? 'Primary allocation' : 'Make primary'}
                        className={`inline-flex items-center gap-1.5 ${
                          a.isDefault ? '' : 'cursor-pointer'
                        }`}
                      >
                        <VscStarFull
                          className={`h-3.5 w-3.5 ${
                            a.isDefault
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[var(--vsc-fg-muted)] opacity-0 group-hover:opacity-100'
                          }`}
                        />
                        {a.port}
                      </button>
                    </td>
                    <td className="px-3 py-0.5 font-mono">{address}</td>
                    <td className="px-3 py-0.5">
                      {editing ? (
                        <input
                          autoFocus
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveNotes(a.id)
                            else if (e.key === 'Escape') setEditingId(null)
                          }}
                          placeholder="Notes…"
                          className="h-[20px] w-full rounded-sm border border-[var(--vsc-accent)] bg-[var(--vsc-input-bg)] px-1 text-[12px] text-[var(--vsc-fg)] outline-none"
                        />
                      ) : (
                        <button
                          onClick={() => {
                            setEditingId(a.id)
                            setNotesDraft(a.notes || '')
                          }}
                          className="w-full cursor-pointer truncate text-left text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]"
                        >
                          {a.notes || <span className="italic opacity-70">Add notes…</span>}
                        </button>
                      )}
                    </td>
                    <td className="px-2 py-0.5">
                      <div className="flex items-center justify-end gap-0.5">
                        {editing ? (
                          <>
                            <ActBtn title="Save" onClick={() => saveNotes(a.id)}>
                              <VscCheck className="h-3.5 w-3.5" />
                            </ActBtn>
                            <ActBtn title="Cancel" onClick={() => setEditingId(null)}>
                              <VscClose className="h-3.5 w-3.5" />
                            </ActBtn>
                          </>
                        ) : (
                          <>
                            <ActBtn
                              title="Copy address"
                              hoverOnly
                              onClick={() => navigator.clipboard.writeText(address)}
                            >
                              <VscCopy className="h-3.5 w-3.5" />
                            </ActBtn>
                            <ActBtn
                              title={
                                a.isDefault
                                  ? 'Primary allocation cannot be deleted'
                                  : 'Delete allocation'
                              }
                              hoverOnly
                              disabled={a.isDefault || busy}
                              danger
                              onClick={() => remove(a)}
                            >
                              <VscTrash className="h-3.5 w-3.5" />
                            </ActBtn>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function ActBtn({
  title,
  onClick,
  children,
  disabled,
  danger,
  hoverOnly,
}: {
  title: string
  onClick: () => void
  children: React.ReactNode
  disabled?: boolean
  danger?: boolean
  hoverOnly?: boolean
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-5 w-5 cursor-pointer items-center justify-center rounded-sm hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30 ${
        hoverOnly ? 'opacity-0 group-hover:opacity-100' : ''
      } ${danger ? 'text-red-400 hover:text-red-300' : 'text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'}`}
    >
      {children}
    </button>
  )
}
