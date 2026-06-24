'use client'

import React from 'react'
import { VscChevronRight } from 'react-icons/vsc'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { fileIconFor } from '../lib/language'

export default function Breadcrumb({ groupId }: { groupId: string }) {
  const activePath = useVscodeStore(
    (s) => s.groups.find((g) => g.id === groupId)?.activePath ?? null
  )
  const setExpanded = useVscodeStore((s) => s.setExpanded)
  const loadDir = useVscodeStore((s) => s.loadDir)

  if (!activePath || activePath === SETTINGS_PATH) return null

  const parts = activePath.split('/').filter(Boolean)
  const { Icon, className } = fileIconFor(parts[parts.length - 1] || '')

  const revealDir = (index: number) => {
    let acc = ''
    for (let i = 0; i <= index; i++) {
      acc = acc + '/' + parts[i]
      setExpanded(acc, true)
      void loadDir(acc)
    }
  }

  return (
    <div className="vsc-scroll-x flex h-[22px] shrink-0 items-center overflow-x-auto whitespace-nowrap bg-[var(--vsc-bg)] px-3 text-[12px] text-[var(--vsc-fg-muted)]">
      {parts.map((part, i) => {
        const isLast = i === parts.length - 1
        return (
          <span key={i} className="flex items-center">
            {i > 0 && <VscChevronRight className="h-3.5 w-3.5 opacity-50" />}
            <button
              onClick={() => !isLast && revealDir(i)}
              className={`flex items-center gap-1 px-1 hover:text-[var(--vsc-fg)] ${
                isLast ? 'text-[var(--vsc-fg)]' : 'cursor-pointer'
              }`}
            >
              {isLast && <Icon className={`h-3.5 w-3.5 ${className}`} />}
              {part}
            </button>
          </span>
        )
      })}
    </div>
  )
}
