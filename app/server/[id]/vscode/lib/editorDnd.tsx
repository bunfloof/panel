'use client'

import React from 'react'
import type { Orientation, SplitSide } from '@/stores/vscodeStore'

/**
 * Shared drop-target detection for dragging tabs (across groups) and files
 * (from the explorer) onto the editor area. Used by both EditorTabs and
 * FileTree so the split/move behaviour and the highlight overlay stay identical.
 */
export interface EditorDropTarget {
  groupId: string
  /** 'group' = add to that group; 'split' = open in a new group on `side`. */
  kind: 'group' | 'split'
  direction?: Orientation
  side?: SplitSide
  rect: { left: number; top: number; width: number; height: number }
  /** Insertion index when hovering over a tab strip (else append). */
  insertIndex?: number
}

// Outer fraction of an editor group that triggers a split rather than an add.
const SPLIT_EDGE = 0.25

const contains = (r: DOMRect, x: number, y: number) =>
  x >= r.left && x < r.right && y >= r.top && y < r.bottom

export function detectEditorDropTarget(
  x: number,
  y: number
): EditorDropTarget | null {
  // Resolve the target group *geometrically* by which cell's rect contains the
  // cursor. The cells tile the editor area without overlap, so exactly one
  // matches. We can't trust elementFromPoint/closest here because Monaco renders
  // fixed/overflow widgets that belong to another group's DOM subtree and can
  // sit over a different column — which would split the wrong group.
  const cells = Array.from(
    document.querySelectorAll('[data-editor-group]')
  ) as HTMLElement[]
  let groupEl: HTMLElement | null = null
  for (const cell of cells) {
    if (contains(cell.getBoundingClientRect(), x, y)) {
      groupEl = cell
      break
    }
  }
  if (!groupEl) return null

  const groupId = groupEl.getAttribute('data-editor-group') || ''
  const box = groupEl.getBoundingClientRect()
  const full = { left: box.left, top: box.top, width: box.width, height: box.height }

  // Over this group's tab strip → add to it, remembering the insertion index.
  const strip = groupEl.querySelector('[data-tab-strip]') as HTMLElement | null
  if (strip && contains(strip.getBoundingClientRect(), x, y)) {
    let insertIndex: number | undefined
    const tabEls = Array.from(
      strip.querySelectorAll('[data-tab-index]')
    ) as HTMLElement[]
    for (const t of tabEls) {
      const r = t.getBoundingClientRect()
      if (x >= r.left && x < r.right) {
        const i = Number(t.getAttribute('data-tab-index'))
        insertIndex = x < r.left + r.width / 2 ? i : i + 1
        break
      }
    }
    return { groupId, kind: 'group', insertIndex, rect: full }
  }

  // Over the editor body → split toward whichever edge is nearest, or add to
  // the group when near the center. Any edge is allowed, so splits nest 2D.
  const fx = (x - box.left) / box.width
  const fy = (y - box.top) / box.height
  const left = fx
  const right = 1 - fx
  const top = fy
  const bottom = 1 - fy
  const min = Math.min(left, right, top, bottom)
  if (min < SPLIT_EDGE) {
    if (min === left)
      return {
        groupId,
        kind: 'split',
        direction: 'row',
        side: 'before',
        rect: { ...full, width: box.width / 2 },
      }
    if (min === right)
      return {
        groupId,
        kind: 'split',
        direction: 'row',
        side: 'after',
        rect: { ...full, left: box.left + box.width / 2, width: box.width / 2 },
      }
    if (min === top)
      return {
        groupId,
        kind: 'split',
        direction: 'column',
        side: 'before',
        rect: { ...full, height: box.height / 2 },
      }
    return {
      groupId,
      kind: 'split',
      direction: 'column',
      side: 'after',
      rect: { ...full, top: box.top + box.height / 2, height: box.height / 2 },
    }
  }
  return { groupId, kind: 'group', rect: full }
}

export function EditorDropOverlay({ target }: { target: EditorDropTarget }) {
  return (
    <div
      className="pointer-events-none fixed z-[90]"
      style={{
        left: target.rect.left,
        top: target.rect.top,
        width: target.rect.width,
        height: target.rect.height,
        background: 'color-mix(in srgb, var(--vsc-accent) 20%, transparent)',
        transition:
          'left 80ms ease, top 80ms ease, width 80ms ease, height 80ms ease',
      }}
    />
  )
}
