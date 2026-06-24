'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { Copy, Star, RefreshCw } from 'lucide-react'
import { getServerAllocations } from '@/api/server/network'
import { Allocation } from '@/api/server/getServer'
import { httpErrorToHuman } from '@/api/http'
import { vscError } from '../lib/toast'
import { Spinner } from '@/components/ui/spinner'

interface Props {
  serverId: string
  reloadSignal: number
}

export default function PortsPanel({ serverId, reloadSignal }: Props) {
  const [allocations, setAllocations] = useState<Allocation[] | null>(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    getServerAllocations(serverId)
      .then((data) => setAllocations(data))
      .catch((e) => {
        vscError(httpErrorToHuman(e))
        setAllocations([])
      })
      .finally(() => setLoading(false))
  }, [serverId])

  useEffect(() => {
    load()
  }, [load, reloadSignal])

  const copy = (text: string) => navigator.clipboard.writeText(text)

  return (
    <div className="vsc-scroll h-full min-h-0 overflow-auto bg-[var(--vsc-bg)] text-[13px] text-[var(--vsc-fg)]">
      {allocations === null ? (
        <div className="flex h-full items-center justify-center">
          <Spinner className="text-[var(--vsc-fg-muted)]" />
        </div>
      ) : allocations.length === 0 ? (
        <div className="px-3 py-4 text-[var(--vsc-fg-muted)]">
          No port allocations for this server.
        </div>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-[var(--vsc-fg-muted)]">
              <th className="px-3 py-1.5 font-medium">Port</th>
              <th className="px-3 py-1.5 font-medium">Address</th>
              <th className="px-3 py-1.5 font-medium">Notes</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {allocations.map((a) => {
              const host = a.alias || a.ip
              const address = `${host}:${a.port}`
              return (
                <tr
                  key={a.id}
                  className="group border-t border-[var(--vsc-border)] hover:bg-[var(--vsc-hover)]"
                >
                  <td className="px-3 py-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      {a.isDefault && (
                        <Star
                          className="h-3.5 w-3.5 fill-current text-amber-400"
                          aria-label="Primary"
                        />
                      )}
                      {a.port}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 font-mono">{address}</td>
                  <td className="px-3 py-1.5 text-[var(--vsc-fg-muted)]">
                    {a.notes || '—'}
                  </td>
                  <td className="px-2 py-1.5">
                    <button
                      title="Copy address"
                      onClick={() => copy(address)}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] opacity-0 hover:bg-white/10 hover:text-[var(--vsc-fg)] group-hover:opacity-100"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {loading && allocations !== null && (
        <div className="px-3 py-1 text-[11px] text-[var(--vsc-fg-muted)]">
          <RefreshCw className="mr-1 inline h-3 w-3 animate-spin" />
          Refreshing…
        </div>
      )}
    </div>
  )
}
