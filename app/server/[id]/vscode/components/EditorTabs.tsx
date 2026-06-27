'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  VscClose,
  VscSettingsGear,
  VscSplitHorizontal,
  VscSplitVertical,
} from 'react-icons/vsc'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { fileIconFor } from '../lib/language'
import {
  detectEditorDropTarget,
  EditorDropOverlay,
  type EditorDropTarget,
} from '../lib/editorDnd'
import {
  ContextMenu,
  ContextMenuTrigger,
  VscMenuContent,
  VscMenuItem,
  VscMenuSeparator,
} from './vsc-menu'

const TOUCH_HOLD_MS = 220
const DRAG_THRESHOLD = 5

export default function EditorTabs({ groupId }: { groupId: string }) {
  const {
    tabs,
    activePath,
    groupCount,
    setActive,
    closeTab,
    closeOtherTabs,
    moveTab,
    moveTabToGroup,
    splitTab,
    closeGroup,
    setActiveGroup,
  } = useVscodeStore(
    useShallow((s) => {
      const g = s.groups.find((x) => x.id === groupId)
      return {
        tabs: g?.tabs ?? [],
        activePath: g?.activePath ?? null,
        groupCount: s.groups.length,
        setActive: s.setActive,
        closeTab: s.closeTab,
        closeOtherTabs: s.closeOtherTabs,
        moveTab: s.moveTab,
        moveTabToGroup: s.moveTabToGroup,
        splitTab: s.splitTab,
        closeGroup: s.closeGroup,
        setActiveGroup: s.setActiveGroup,
      }
    })
  )

  const [insertIndex, setInsertIndex] = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<EditorDropTarget | null>(null)
  const [dragLabel, setDragLabel] = useState<string | null>(null)
  const dragIdx = useRef<number | null>(null)
  const dragPath = useRef<string | null>(null)
  const dragName = useRef<string | null>(null)
  const started = useRef(false)
  const justDragged = useRef(false)
  const startX = useRef(0)
  const insertRef = useRef<number | null>(null)
  const targetRef = useRef<EditorDropTarget | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const moveHandler = useRef<((e: PointerEvent) => void) | null>(null)
  const upHandler = useRef<((e: PointerEvent) => void) | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const activeTabRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)

  const positionGhost = (x: number, y: number) => {
    if (ghostRef.current)
      ghostRef.current.style.transform = `translate(${x + 12}px, ${y + 12}px)`
  }

  // Task 1: keep the active tab in view — opening a file scrolls the strip to it.
  useEffect(() => {
    const el = activeTabRef.current
    const container = scrollRef.current
    if (!el || !container) return
    const er = el.getBoundingClientRect()
    const cr = container.getBoundingClientRect()
    if (er.left < cr.left) {
      container.scrollBy({ left: er.left - cr.left - 8, behavior: 'smooth' })
    } else if (er.right > cr.right) {
      container.scrollBy({ left: er.right - cr.right + 8, behavior: 'smooth' })
    }
  }, [activePath, tabs.length])

  // Let the mouse wheel scroll the tab strip horizontally. Needs a native
  // non-passive listener because React's onWheel can't preventDefault.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return
      if (el.scrollWidth <= el.clientWidth) return
      el.scrollLeft += e.deltaY
      e.preventDefault()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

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

  const computeTarget = (x: number, y: number) => {
    const t = detectEditorDropTarget(x, y)
    if (t && t.kind === 'group' && t.groupId === groupId) {
      // Reorder within this group (only the strip yields an insert index).
      const idx = t.insertIndex ?? tabs.length
      insertRef.current = idx
      setInsertIndex(idx)
      targetRef.current = null
      setDropTarget(null)
    } else if (t) {
      targetRef.current = t
      setDropTarget(t)
      insertRef.current = null
      setInsertIndex(null)
    } else {
      insertRef.current = null
      targetRef.current = null
      setInsertIndex(null)
      setDropTarget(null)
    }
  }

  const onPointerDown = (e: React.PointerEvent, index: number) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    setActiveGroup(groupId)
    dragIdx.current = index
    dragPath.current = tabs[index]?.path ?? null
    dragName.current = tabs[index]?.name ?? null
    started.current = false
    startX.current = e.clientX

    const begin = () => {
      started.current = true
      document.body.style.userSelect = 'none'
      setDragLabel(dragName.current)
    }

    const onMove = (ev: PointerEvent) => {
      if (dragIdx.current == null) return
      if (!started.current) {
        if (ev.pointerType === 'touch') {
          if (Math.abs(ev.clientX - startX.current) > 8) {
            dragIdx.current = null
            cleanup()
          }
          return
        }
        if (Math.abs(ev.clientX - startX.current) > DRAG_THRESHOLD) begin()
        else return
      }
      positionGhost(ev.clientX, ev.clientY)
      computeTarget(ev.clientX, ev.clientY)
    }

    const onUp = () => {
      const from = dragIdx.current
      const path = dragPath.current
      const ins = insertRef.current
      const target = targetRef.current
      if (started.current && from != null) {
        justDragged.current = true
        setTimeout(() => (justDragged.current = false), 300)
        if (ins != null) {
          let to = ins
          if (to > from) to -= 1
          if (to !== from) moveTab(groupId, from, to)
        } else if (target && path) {
          if (target.kind === 'split' && target.side) {
            // Split the group we dropped on (target.groupId), moving this tab
            // out of its source group (groupId).
            splitTab(
              path,
              groupId,
              target.direction ?? 'row',
              target.side,
              false,
              target.groupId
            )
          } else if (target.kind === 'group' && target.groupId !== groupId) {
            moveTabToGroup(path, groupId, target.groupId, target.insertIndex)
          }
        }
      }
      dragIdx.current = null
      dragPath.current = null
      dragName.current = null
      started.current = false
      insertRef.current = null
      targetRef.current = null
      setInsertIndex(null)
      setDropTarget(null)
      setDragLabel(null)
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

  return (
    <div
      className="flex h-[35px] shrink-0 items-stretch bg-[var(--vsc-tabbar)]"
      onPointerDown={() => setActiveGroup(groupId)}
    >
      <div
        ref={scrollRef}
        data-tab-strip={groupId}
        className="vsc-scroll-x flex min-w-0 flex-1 items-stretch overflow-x-auto"
      >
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
                    ref={active ? activeTabRef : undefined}
                    data-tab-index={index}
                    onPointerDown={(e) => onPointerDown(e, index)}
                    onClick={() => {
                      if (justDragged.current) {
                        justDragged.current = false
                        return
                      }
                      setActive(groupId, tab.path)
                    }}
                    onMouseDown={(e) => {
                      if (e.button === 1) {
                        e.preventDefault()
                        closeTab(groupId, tab.path)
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
                      <VscSettingsGear className="h-4 w-4 shrink-0 text-[var(--vsc-fg-muted)]" />
                    ) : (
                      <Icon className={`h-4 w-4 shrink-0 ${className}`} />
                    )}
                    <span className="truncate">{tab.name}</span>
                    <button
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        closeTab(groupId, tab.path)
                      }}
                      className="ml-1 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-sm hover:bg-white/15"
                    >
                      {tab.dirty ? (
                        <span className="h-2 w-2 rounded-full bg-current group-hover:hidden" />
                      ) : null}
                      <VscClose
                        className={`h-3.5 w-3.5 ${
                          tab.dirty ? 'hidden group-hover:block' : ''
                        } ${active ? '' : 'opacity-0 group-hover:opacity-100'}`}
                      />
                    </button>
                  </div>
                </ContextMenuTrigger>
                <VscMenuContent className="w-48">
                  <VscMenuItem onClick={() => closeTab(groupId, tab.path)}>
                    Close
                  </VscMenuItem>
                  <VscMenuItem onClick={() => closeOtherTabs(groupId, tab.path)}>
                    Close Others
                  </VscMenuItem>
                  {!isSettings && (
                    <>
                      <VscMenuSeparator />
                      <VscMenuItem
                        onClick={() => splitTab(tab.path, groupId, 'row', 'after', true)}
                      >
                        Split Right
                      </VscMenuItem>
                      <VscMenuItem
                        onClick={() =>
                          splitTab(tab.path, groupId, 'column', 'after', true)
                        }
                      >
                        Split Down
                      </VscMenuItem>
                    </>
                  )}
                </VscMenuContent>
              </ContextMenu>
            </React.Fragment>
          )
        })}
        {insertIndex === tabs.length && <InsertBar />}
      </div>

      {/* Per-group actions (split / close group). */}
      <div className="flex shrink-0 items-center gap-0.5 border-l border-[var(--vsc-border)] px-1">
        {activePath && (
          <>
            <button
              title="Split Editor Right"
              onClick={() => splitTab(activePath, groupId, 'row', 'after', true)}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)]"
            >
              <VscSplitHorizontal className="h-4 w-4" />
            </button>
            <button
              title="Split Editor Down"
              onClick={() => splitTab(activePath, groupId, 'column', 'after', true)}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)]"
            >
              <VscSplitVertical className="h-4 w-4" />
            </button>
          </>
        )}
        {groupCount > 1 && (
          <button
            title="Close Group"
            onClick={() => closeGroup(groupId)}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)]"
          >
            <VscClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {dropTarget && <EditorDropOverlay target={dropTarget} />}

      {/* Floating drag badge showing the tab being dragged. */}
      {dragLabel && (
        <div
          ref={ghostRef}
          className="pointer-events-none fixed left-0 top-0 z-[100] rounded-sm border border-[var(--vsc-accent)] bg-[var(--vsc-sidebar)] px-2 py-0.5 text-[12px] text-[var(--vsc-fg)] shadow-lg"
        >
          {dragLabel}
        </div>
      )}
    </div>
  )
}

function InsertBar() {
  return <div className="w-[2px] shrink-0 self-stretch bg-[var(--vsc-accent)]" />
}
