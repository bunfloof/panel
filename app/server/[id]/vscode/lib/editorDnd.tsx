'use client'

import React from 'react'

/**
 * Shared drop-target detection for dragging tabs (across groups) and files
 * (from the explorer) onto the editor area. Used by both EditorTabs and
 * FileTree so the split/move behaviour and the highlight overlay stay identical.
 */
export interface EditorDropTarget {
  groupId: string
  /** 'group' = add to that group; 'split' = open in a new group on `side`. */
  kind: 'group' | 'split'
  side?: 'left' | 'right'
  rect: { left: number; top: number; width: number; height: number }
  /** Insertion index when hovering over a tab strip (else append). */
  insertIndex?: number
}

// Outer fraction of an editor group that triggers a split rather than an add.
const SPLIT_EDGE = 0.28

export function detectEditorDropTarget(
  x: number,
  y: number
): EditorDropTarget | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  if (!el) return null

  // Over a tab strip → add to that group, remembering the insertion index.
  const strip = el.closest('[data-tab-strip]') as HTMLElement | null
  if (strip) {
    const groupId = strip.getAttribute('data-tab-strip') || ''
    const groupEl = strip.closest('[data-editor-group]') as HTMLElement | null
    const box = (groupEl ?? strip).getBoundingClientRect()
    const tabEl = el.closest('[data-tab-index]') as HTMLElement | null
    let insertIndex: number | undefined
    if (tabEl) {
      const i = Number(tabEl.getAttribute('data-tab-index'))
      const r = tabEl.getBoundingClientRect()
      insertIndex = x < r.left + r.width / 2 ? i : i + 1
    }
    return {
      groupId,
      kind: 'group',
      insertIndex,
      rect: { left: box.left, top: box.top, width: box.width, height: box.height },
    }
  }

  // Over the editor body → split to a side, or add if near the center.
  const groupEl = el.closest('[data-editor-group]') as HTMLElement | null
  if (groupEl) {
    const groupId = groupEl.getAttribute('data-editor-group') || ''
    const box = groupEl.getBoundingClientRect()
    const fx = (x - box.left) / box.width
    if (fx < SPLIT_EDGE)
      return {
        groupId,
        kind: 'split',
        side: 'left',
        rect: { left: box.left, top: box.top, width: box.width / 2, height: box.height },
      }
    if (fx > 1 - SPLIT_EDGE)
      return {
        groupId,
        kind: 'split',
        side: 'right',
        rect: {
          left: box.left + box.width / 2,
          top: box.top,
          width: box.width / 2,
          height: box.height,
        },
      }
    return {
      groupId,
      kind: 'group',
      rect: { left: box.left, top: box.top, width: box.width, height: box.height },
    }
  }

  return null
}

export function EditorDropOverlay({ target }: { target: EditorDropTarget }) {
  return (
    <div
      className="pointer-events-none fixed z-[90] rounded-sm"
      style={{
        left: target.rect.left,
        top: target.rect.top,
        width: target.rect.width,
        height: target.rect.height,
        background: 'color-mix(in srgb, var(--vsc-accent) 20%, transparent)',
        boxShadow: 'inset 0 0 0 2px var(--vsc-accent)',
        transition:
          'left 80ms ease, top 80ms ease, width 80ms ease, height 80ms ease',
      }}
    />
  )
}
