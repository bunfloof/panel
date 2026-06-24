'use client'

import React, { useRef, useState } from 'react'
import { X, Settings as SettingsIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { fileIconFor } from '../lib/language'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'

export default function EditorTabs() {
  const { tabs, activePath, setActive, closeTab, closeOtherTabs, moveTab } =
    useVscodeStore(
      useShallow((s) => ({
        tabs: s.tabs,
        activePath: s.activePath,
        setActive: s.setActive,
        closeTab: s.closeTab,
        closeOtherTabs: s.closeOtherTabs,
        moveTab: s.moveTab,
      }))
    )

  const dragIndex = useRef<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  if (tabs.length === 0)
    return <div className="h-[35px] shrink-0 bg-[var(--vsc-tabbar)]" />

  return (
    <div className="vsc-scroll-x flex h-[35px] shrink-0 items-stretch overflow-x-auto bg-[var(--vsc-tabbar)]">
      {tabs.map((tab, index) => {
        const active = tab.path === activePath
        const isSettings = tab.path === SETTINGS_PATH
        const { Icon, className } = fileIconFor(tab.name)
        return (
          <ContextMenu key={tab.path}>
            <ContextMenuTrigger asChild>
              <div
                draggable
                onDragStart={(e) => {
                  dragIndex.current = index
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/tab-index', String(index))
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (overIndex !== index) setOverIndex(index)
                }}
                onDragLeave={() => setOverIndex((v) => (v === index ? null : v))}
                onDrop={(e) => {
                  e.preventDefault()
                  const from = dragIndex.current
                  if (from != null && from !== index) moveTab(from, index)
                  dragIndex.current = null
                  setOverIndex(null)
                }}
                onDragEnd={() => {
                  dragIndex.current = null
                  setOverIndex(null)
                }}
                onClick={() => setActive(tab.path)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault()
                    closeTab(tab.path)
                  }
                }}
                title={isSettings ? 'Settings' : tab.path}
                className={`group relative flex max-w-[200px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-[var(--vsc-border)] px-2.5 text-[13px] select-none ${
                  active
                    ? 'bg-[var(--vsc-tab-active)] text-[var(--vsc-fg)]'
                    : 'bg-[var(--vsc-tab-inactive)] text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'
                } ${overIndex === index ? 'outline-1 -outline-offset-1 outline-[var(--vsc-accent)]' : ''}`}
              >
                {active && (
                  <span className="absolute inset-x-0 top-0 h-[1px] bg-[var(--vsc-accent)]" />
                )}
                {isSettings ? (
                  <SettingsIcon className="h-4 w-4 shrink-0 text-[var(--vsc-fg-muted)]" />
                ) : (
                  <Icon className={`h-4 w-4 shrink-0 ${className}`} />
                )}
                <span className="truncate">{tab.name}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(tab.path)
                  }}
                  className="ml-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm hover:bg-white/15"
                >
                  {tab.dirty ? (
                    <span className="h-2 w-2 rounded-full bg-current group-hover:hidden" />
                  ) : null}
                  <X
                    className={`h-3.5 w-3.5 ${
                      tab.dirty ? 'hidden group-hover:block' : ''
                    } ${active ? '' : 'opacity-0 group-hover:opacity-100'}`}
                  />
                </button>
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent className="w-44">
              <ContextMenuItem onClick={() => closeTab(tab.path)}>
                Close
              </ContextMenuItem>
              <ContextMenuItem onClick={() => closeOtherTabs(tab.path)}>
                Close Others
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        )
      })}
    </div>
  )
}
