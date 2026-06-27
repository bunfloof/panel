'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  useVscodeStore,
  type LayoutNode,
  type BranchNode,
  type Orientation,
} from '@/stores/vscodeStore'
import EditorTabs from './EditorTabs'
import Breadcrumb from './Breadcrumb'
import MonacoEditorPane from './MonacoEditorPane'

interface Rect {
  left: number
  top: number
  width: number
  height: number
}
interface LeafRect {
  groupId: string
  rect: Rect
}
interface Sash {
  key: string
  branchId: string
  index: number
  direction: Orientation
  pos: number // boundary coordinate (%) along the split axis
  crossStart: number // start of the perpendicular span (%)
  crossLen: number // length of the perpendicular span (%)
  branchMainPct: number // branch size along its axis, as % of the whole grid
}

/** Walk the layout tree into absolute %-rects for panes + draggable sashes. */
function geometry(
  node: LayoutNode,
  rect: Rect,
  leaves: LeafRect[],
  sashes: Sash[]
): void {
  if (node.type === 'leaf') {
    leaves.push({ groupId: node.groupId, rect })
    return
  }
  const total = node.children.reduce((s, c) => s + c.size, 0) || node.children.length
  let offset = 0
  node.children.forEach((child, i) => {
    const frac = child.size / total
    const childRect: Rect =
      node.direction === 'row'
        ? {
            left: rect.left + offset * rect.width,
            top: rect.top,
            width: frac * rect.width,
            height: rect.height,
          }
        : {
            left: rect.left,
            top: rect.top + offset * rect.height,
            width: rect.width,
            height: frac * rect.height,
          }
    geometry(child, childRect, leaves, sashes)
    offset += frac
    if (i < node.children.length - 1) {
      if (node.direction === 'row') {
        sashes.push({
          key: `${node.id}:${i}`,
          branchId: node.id,
          index: i,
          direction: 'row',
          pos: rect.left + offset * rect.width,
          crossStart: rect.top,
          crossLen: rect.height,
          branchMainPct: rect.width,
        })
      } else {
        sashes.push({
          key: `${node.id}:${i}`,
          branchId: node.id,
          index: i,
          direction: 'column',
          pos: rect.top + offset * rect.height,
          crossStart: rect.left,
          crossLen: rect.width,
          branchMainPct: rect.height,
        })
      }
    }
  })
}

const findBranch = (node: LayoutNode, id: string): BranchNode | null => {
  if (node.type === 'leaf') return null
  if (node.id === id) return node
  for (const c of node.children) {
    const found = findBranch(c, id)
    if (found) return found
  }
  return null
}

export default function EditorGrid({ serverId }: { serverId: string }) {
  const layout = useVscodeStore((s) => s.layout)
  const groups = useVscodeStore((s) => s.groups)
  const setActiveGroup = useVscodeStore((s) => s.setActiveGroup)
  const setBranchSizes = useVscodeStore((s) => s.setBranchSizes)
  const persistLayout = useVscodeStore((s) => s.persistLayout)

  const containerRef = useRef<HTMLDivElement>(null)
  const [resizing, setResizing] = useState<Orientation | null>(null)
  const drag = useRef<{
    branchId: string
    index: number
    direction: Orientation
    start: number
    pxMain: number
    base: number[]
    total: number
  } | null>(null)

  const { rectById, sashes } = useMemo(() => {
    const leaves: LeafRect[] = []
    const list: Sash[] = []
    geometry(layout, { left: 0, top: 0, width: 100, height: 100 }, leaves, list)
    const map: Record<string, Rect> = {}
    for (const l of leaves) map[l.groupId] = l.rect
    return { rectById: map, sashes: list }
  }, [layout])

  const startResize = useCallback(
    (sash: Sash, e: React.PointerEvent) => {
      const el = containerRef.current
      if (!el) return
      const branch = findBranch(useVscodeStore.getState().layout, sash.branchId)
      if (!branch) return
      const containerMain =
        sash.direction === 'row' ? el.clientWidth : el.clientHeight
      drag.current = {
        branchId: sash.branchId,
        index: sash.index,
        direction: sash.direction,
        start: sash.direction === 'row' ? e.clientX : e.clientY,
        pxMain: (containerMain * sash.branchMainPct) / 100,
        base: branch.children.map((c) => c.size),
        total: branch.children.reduce((s, c) => s + c.size, 0),
      }
      setResizing(sash.direction)
    },
    []
  )

  useEffect(() => {
    if (!resizing) return
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d || d.pxMain <= 0) return
      const cur = d.direction === 'row' ? e.clientX : e.clientY
      const deltaSize = ((cur - d.start) * d.total) / d.pxMain
      const min = (80 * d.total) / d.pxMain
      let a = d.base[d.index] + deltaSize
      let b = d.base[d.index + 1] - deltaSize
      if (a < min) {
        b -= min - a
        a = min
      }
      if (b < min) {
        a -= min - b
        b = min
      }
      const sizes = [...d.base]
      sizes[d.index] = a
      sizes[d.index + 1] = b
      setBranchSizes(d.branchId, sizes)
    }
    const onUp = () => {
      setResizing(null)
      drag.current = null
      document.body.style.userSelect = ''
      persistLayout()
    }
    document.body.style.userSelect = 'none'
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }
  }, [resizing, setBranchSizes, persistLayout])

  return (
    <div ref={containerRef} className="relative min-h-0 min-w-0 flex-1">
      {groups.map((g) => {
        const r = rectById[g.id]
        if (!r) return null
        return (
          <div
            key={g.id}
            data-editor-group={g.id}
            onPointerDownCapture={() => setActiveGroup(g.id)}
            className="absolute flex flex-col overflow-hidden"
            style={{
              left: `${r.left}%`,
              top: `${r.top}%`,
              width: `${r.width}%`,
              height: `${r.height}%`,
            }}
          >
            <EditorTabs groupId={g.id} />
            <Breadcrumb groupId={g.id} />
            <div className="min-h-0 flex-1">
              <MonacoEditorPane serverId={serverId} groupId={g.id} />
            </div>
          </div>
        )
      })}

      {/* Draggable split sashes overlaid on the branch boundaries. */}
      {sashes.map((s) => {
        const isRow = s.direction === 'row'
        const activeSash =
          resizing &&
          drag.current?.branchId === s.branchId &&
          drag.current?.index === s.index
        return (
          <div
            key={s.key}
            onPointerDown={(e) => {
              e.preventDefault()
              startResize(s, e)
            }}
            className={`group absolute z-20 touch-none ${
              isRow ? 'cursor-ew-resize' : 'cursor-ns-resize'
            }`}
            style={
              isRow
                ? {
                    left: `${s.pos}%`,
                    top: `${s.crossStart}%`,
                    height: `${s.crossLen}%`,
                    width: 8,
                    transform: 'translateX(-50%)',
                  }
                : {
                    top: `${s.pos}%`,
                    left: `${s.crossStart}%`,
                    width: `${s.crossLen}%`,
                    height: 8,
                    transform: 'translateY(-50%)',
                  }
            }
          >
            {/* Base 1px separator line. */}
            <div
              className={`absolute bg-[var(--vsc-border)] ${
                isRow
                  ? 'inset-y-0 left-1/2 w-px -translate-x-1/2'
                  : 'inset-x-0 top-1/2 h-px -translate-y-1/2'
              }`}
            />
            {/* 3px accent highlight — appears after a hover delay (instant on
                hover-out and while actively dragging), matching the sidebar /
                terminal resizers. */}
            <div
              className={`absolute transition-colors ${
                activeSash
                  ? 'bg-[var(--vsc-accent)]'
                  : 'group-hover:bg-[var(--vsc-accent)] group-hover:delay-300'
              } ${
                isRow
                  ? 'inset-y-0 left-1/2 w-[3px] -translate-x-1/2'
                  : 'inset-x-0 top-1/2 h-[3px] -translate-y-1/2'
              }`}
              style={activeSash ? { transitionDelay: '0ms' } : undefined}
            />
          </div>
        )
      })}

      {resizing && (
        <div
          className={`fixed inset-0 z-[70] ${
            resizing === 'row' ? 'cursor-ew-resize' : 'cursor-ns-resize'
          }`}
        />
      )}
    </div>
  )
}
