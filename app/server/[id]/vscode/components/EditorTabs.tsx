'use client'

import React from 'react'
import { X } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore } from '@/stores/vscodeStore'
import { fileIconFor } from '../lib/language'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'

export default function EditorTabs() {
  const { tabs, activePath, setActive, closeTab, closeOtherTabs } =
    useVscodeStore(
      useShallow((s) => ({
        tabs: s.tabs,
        activePath: s.activePath,
        setActive: s.setActive,
        closeTab: s.closeTab,
        closeOtherTabs: s.closeOtherTabs,
      }))
    )

  if (tabs.length === 0) return <div className="h-[35px] bg-[#252526]" />

  return (
    <div className="flex h-[35px] shrink-0 items-stretch overflow-x-auto bg-[#252526]">
      {tabs.map((tab) => {
        const active = tab.path === activePath
        const { Icon, className } = fileIconFor(tab.name)
        return (
          <ContextMenu key={tab.path}>
            <ContextMenuTrigger asChild>
              <div
                onClick={() => setActive(tab.path)}
                onMouseDown={(e) => {
                  // Middle-click closes the tab, like a browser/VSCode.
                  if (e.button === 1) {
                    e.preventDefault()
                    closeTab(tab.path)
                  }
                }}
                title={tab.path}
                className={`group flex max-w-[200px] shrink-0 cursor-pointer items-center gap-1.5 border-r border-[#1e1e1e] px-2.5 text-[13px] select-none ${
                  active
                    ? 'bg-[#1e1e1e] text-white'
                    : 'bg-[#2d2d2d] text-zinc-400 hover:bg-[#2a2d2e]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${className}`} />
                <span className="truncate">{tab.name}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(tab.path)
                  }}
                  className="ml-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm hover:bg-white/15"
                >
                  {tab.dirty ? (
                    <span
                      className="h-2 w-2 rounded-full bg-current group-hover:hidden"
                      aria-label="unsaved"
                    />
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
