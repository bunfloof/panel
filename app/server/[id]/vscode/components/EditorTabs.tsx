'use client'

import React, { useCallback, useRef, useState } from 'react'
import { X, Settings as SettingsIcon } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { fileIconFor } from '../lib/language'
import {
  ContextMenu,
  ContextMenuTrigger,
  VscMenuContent,
  VscMenuItem,
} from './vsc-menu'

const TOUCH_HOLD_MS = 220
const DRAG_THRESHOLD = 5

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

  const [insertIndex, setInsertIndex] = useState<number | null>(null)
  const dragIdx = useRef<number | null>(null)
  const started = useRef(false)
  const justDragged = useRef(false)
  const startX = useRef(0)
  const insertRef = useRef<number | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const moveHandler = useRef<((e: PointerEvent) => void) | null>(null)
  const upHandler = useRef<((e: PointerEvent) => void) | null>(null)

  const cleanup = useCallback(() => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
    if (moveHandler.current)
      window.removeEventListener('pointermove', moveHandler.current)
    if (upHandler.current) {
      window.removeEventListener('pointerup', upHandler.current)
      window.removeEventListener('pointercancel', upHandler.current)
    }
    moveHandler.current = null
    upHandler.current = null
    document.body.style.userSelect = ''
  }, [])

  const computeInsert = (x: number, y: number) => {
    const tabEl = (
      document.elementFromPoint(x, y) as HTMLElement | null
    )?.closest('[data-tab-index]') as HTMLElement | null
    if (!tabEl) return
    const i = Number(tabEl.getAttribute('data-tab-index'))
    const rect = tabEl.getBoundingClientRect()
    const before = x < rect.left + rect.width / 2
    const idx = before ? i : i + 1
    insertRef.current = idx
    setInsertIndex(idx)
  }

  const onPointerDown = (e: React.PointerEvent, index: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    dragIdx.current = index
    started.current = false
    startX.current = e.clientX

    const begin = () => {
      started.current = true
      document.body.style.userSelect = 'none'
    }

    const onMove = (ev: PointerEvent) => {
      if (dragIdx.current == null) return
      if (!started.current) {
        if (ev.pointerType === 'touch') {
          // Horizontal scroll of the tab strip — abort the pending hold-drag.
          if (Math.abs(ev.clientX - startX.current) > 8) {
            dragIdx.current = null
            cleanup()
          }
          return
        }
        if (Math.abs(ev.clientX - startX.current) > DRAG_THRESHOLD) begin()
        else return
      }
      computeInsert(ev.clientX, ev.clientY)
    }

    const onUp = () => {
      const from = dragIdx.current
      const to = insertRef.current
      if (started.current && from != null && to != null) {
        justDragged.current = true
        setTimeout(() => (justDragged.current = false), 300)
        let target = to
        if (target > from) target -= 1
        if (target !== from) moveTab(from, target)
      }
      dragIdx.current = null
      started.current = false
      insertRef.current = null
      setInsertIndex(null)
      cleanup()
    }

    moveHandler.current = onMove
    upHandler.current = onUp
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    if (e.pointerType === 'touch') {
      holdTimer.current = setTimeout(begin, TOUCH_HOLD_MS)
    }
  }

  if (tabs.length === 0)
    return <div className="h-[35px] shrink-0 bg-[var(--vsc-tabbar)]" />

  return (
    <div className="vsc-scroll-x flex h-[35px] shrink-0 items-stretch overflow-x-auto bg-[var(--vsc-tabbar)]">
      {tabs.map((tab, index) => {
        const active = tab.path === activePath
        const isSettings = tab.path === SETTINGS_PATH
        const { Icon, className } = fileIconFor(tab.name)
        return (
          <React.Fragment key={tab.path}>
            {insertIndex === index && <InsertBar />}
            <ContextMenu>
              <ContextMenuTrigger asChild>
                <div
                  data-tab-index={index}
                  onPointerDown={(e) => onPointerDown(e, index)}
                  onClick={() => {
                    if (justDragged.current) {
                      justDragged.current = false
                      return
                    }
                    setActive(tab.path)
                  }}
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
                  }`}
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
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation()
                      closeTab(tab.path)
                    }}
                    className="ml-1 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-sm hover:bg-white/15"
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
              <VscMenuContent className="w-44">
                <VscMenuItem onClick={() => closeTab(tab.path)}>Close</VscMenuItem>
                <VscMenuItem onClick={() => closeOtherTabs(tab.path)}>
                  Close Others
                </VscMenuItem>
              </VscMenuContent>
            </ContextMenu>
          </React.Fragment>
        )
      })}
      {insertIndex === tabs.length && <InsertBar />}
    </div>
  )
}

function InsertBar() {
  return <div className="w-[2px] shrink-0 self-stretch bg-[var(--vsc-accent)]" />
}
