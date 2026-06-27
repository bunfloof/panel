import { create } from 'zustand'
import { loadDirectory, getFileContents, FileObject } from '@/api/server/files'

/**
 * Lightweight path helpers (avoid pulling in node's `path` polyfill in the store).
 * All paths are absolute, POSIX-style, starting with '/'.
 */
export const joinPath = (dir: string, name: string): string => {
  if (dir === '/' || dir === '') return `/${name}`
  return `${dir.replace(/\/+$/, '')}/${name}`
}

export const dirnamePath = (path: string): string => {
  if (path === '/' || !path.includes('/')) return '/'
  const trimmed = path.replace(/\/+$/, '')
  const idx = trimmed.lastIndexOf('/')
  return idx <= 0 ? '/' : trimmed.slice(0, idx)
}

export const basenamePath = (path: string): string => {
  const trimmed = path.replace(/\/+$/, '')
  const idx = trimmed.lastIndexOf('/')
  return idx < 0 ? trimmed : trimmed.slice(idx + 1)
}

/** Strip the leading slash so a path can be used relative to root '/'. */
export const toRootRelative = (path: string): string => path.replace(/^\/+/, '')

export const SETTINGS_PATH = 'vscode://settings'

/** Transient status of the most recent file save, shown in the status bar. */
export type SaveState = 'idle' | 'saving' | 'saved'

/** Split axis: 'row' = side by side (left/right), 'column' = stacked (up/down). */
export type Orientation = 'row' | 'column'

/** Which side of a target a new split lands on, relative to the split axis. */
export type SplitSide = 'before' | 'after'

export interface OpenTab {
  path: string
  name: string
  mimetype: string
  editable: boolean
  isImage: boolean
  dirty: boolean
}

/** An editor group is one pane: its own tab strip + active tab. */
export interface EditorGroup {
  id: string
  tabs: OpenTab[]
  activePath: string | null
}

/**
 * The editor area is a tree (like VSCode's grid): leaves are editor groups,
 * branches are split containers that arrange their children along one axis.
 * This is what makes nested 2D splits (columns containing rows, etc.) possible.
 * `size` is a flex weight relative to siblings within the same branch.
 */
export interface LeafNode {
  type: 'leaf'
  groupId: string
  size: number
}
export interface BranchNode {
  type: 'branch'
  id: string
  direction: Orientation
  size: number
  children: LayoutNode[]
}
export type LayoutNode = LeafNode | BranchNode

// ---- Layout tree helpers (pure) ----
let branchSeq = 0
const nextBranchId = (): string => `b${++branchSeq}`
const seedBranchSeq = (node: LayoutNode) => {
  if (node.type === 'branch') {
    const n = parseInt(node.id.replace(/^b/, ''), 10)
    if (Number.isFinite(n) && n > branchSeq) branchSeq = n
    node.children.forEach(seedBranchSeq)
  }
}

export const makeLeaf = (groupId: string, size = 1): LeafNode => ({
  type: 'leaf',
  groupId,
  size,
})

export const collectGroupIds = (node: LayoutNode): string[] =>
  node.type === 'leaf' ? [node.groupId] : node.children.flatMap(collectGroupIds)

const wrapLeaf = (
  target: LeafNode,
  newGroupId: string,
  direction: Orientation,
  side: SplitSide
): BranchNode => {
  const half = target.size / 2
  const a: LeafNode = { ...target, size: half }
  const b = makeLeaf(newGroupId, half)
  return {
    type: 'branch',
    id: nextBranchId(),
    direction,
    size: target.size,
    children: side === 'before' ? [b, a] : [a, b],
  }
}

const insertInBranch = (
  branch: BranchNode,
  targetGroupId: string,
  newGroupId: string,
  direction: Orientation,
  side: SplitSide
): BranchNode => {
  const idx = branch.children.findIndex(
    (c) => c.type === 'leaf' && c.groupId === targetGroupId
  )
  if (idx !== -1) {
    const target = branch.children[idx] as LeafNode
    const children = [...branch.children]
    if (branch.direction === direction) {
      // Same axis → add a sibling next to the target (coalesce).
      const half = target.size / 2
      const moved: LeafNode = { ...target, size: half }
      const fresh = makeLeaf(newGroupId, half)
      children.splice(idx, 1, ...(side === 'before' ? [fresh, moved] : [moved, fresh]))
    } else {
      // Cross axis → wrap the target in a perpendicular sub-branch.
      children[idx] = wrapLeaf(target, newGroupId, direction, side)
    }
    return { ...branch, children }
  }
  return {
    ...branch,
    children: branch.children.map((c) =>
      c.type === 'branch'
        ? insertInBranch(c, targetGroupId, newGroupId, direction, side)
        : c
    ),
  }
}

export const insertBeside = (
  root: LayoutNode,
  targetGroupId: string,
  newGroupId: string,
  direction: Orientation,
  side: SplitSide
): LayoutNode => {
  if (root.type === 'leaf') {
    return root.groupId === targetGroupId
      ? wrapLeaf(root, newGroupId, direction, side)
      : root
  }
  return insertInBranch(root, targetGroupId, newGroupId, direction, side)
}

export const removeLeaf = (
  node: LayoutNode,
  groupId: string
): LayoutNode | null => {
  if (node.type === 'leaf') return node.groupId === groupId ? null : node
  const children = node.children
    .map((c) => removeLeaf(c, groupId))
    .filter((c): c is LayoutNode => c !== null)
  if (children.length === 0) return null
  if (children.length === 1) return { ...children[0], size: node.size }
  return { ...node, children }
}

const setSizesIn = (
  node: LayoutNode,
  branchId: string,
  sizes: number[]
): LayoutNode => {
  if (node.type === 'leaf') return node
  if (node.id === branchId)
    return {
      ...node,
      children: node.children.map((c, i) =>
        sizes[i] != null ? { ...c, size: sizes[i] } : c
      ),
    }
  return { ...node, children: node.children.map((c) => setSizesIn(c, branchId, sizes)) }
}

/** Make the tree's leaves match `groupIds` exactly (prune stale, append new). */
const reconcileLayout = (
  node: LayoutNode | null,
  groupIds: string[]
): LayoutNode => {
  let tree = node
  if (tree) {
    for (const id of collectGroupIds(tree)) {
      if (!groupIds.includes(id)) tree = tree ? removeLeaf(tree, id) : null
    }
  }
  const existing = new Set(tree ? collectGroupIds(tree) : [])
  const missing = groupIds.filter((id) => !existing.has(id))
  if (!tree) {
    if (missing.length === 0) return makeLeaf(groupIds[0] ?? 'g1')
    tree = makeLeaf(missing[0])
    for (let i = 1; i < missing.length; i++) {
      const ids = collectGroupIds(tree)
      tree = insertBeside(tree, ids[ids.length - 1], missing[i], 'row', 'after')
    }
    return tree
  }
  for (const id of missing) {
    const ids = collectGroupIds(tree)
    tree = insertBeside(tree, ids[ids.length - 1], id, 'row', 'after')
  }
  return tree
}

interface VscodeState {
  serverId: string | null

  // File tree state
  expanded: Record<string, boolean>
  dirCache: Record<string, FileObject[]>
  loadingDirs: Record<string, boolean>
  contentCache: Record<string, string>

  // Editor groups (panes) + their spatial arrangement (the grid tree).
  groups: EditorGroup[]
  activeGroupId: string
  layout: LayoutNode

  // Transient save indicator for the status bar.
  saveState: SaveState

  // Layout
  sidebarWidth: number
  terminalHeight: number
  terminalOpen: boolean

  // Actions
  setServerId: (id: string) => void
  loadDir: (path: string, force?: boolean) => Promise<FileObject[]>
  prefetchDir: (path: string) => void
  prefetchContent: (path: string) => void
  toggleExpanded: (path: string) => void
  setExpanded: (path: string, value: boolean) => void
  invalidateDir: (path: string) => void

  setActiveGroup: (groupId: string) => void
  openTab: (tab: Omit<OpenTab, 'dirty'>, groupId?: string) => void
  openTabInNewGroup: (
    tab: Omit<OpenTab, 'dirty'>,
    besideGroupId: string,
    direction: Orientation,
    side: SplitSide
  ) => void
  openSettings: (groupId?: string) => void
  closeTab: (groupId: string, path: string) => void
  closeOtherTabs: (groupId: string, path: string) => void
  closeGroup: (groupId: string) => void
  mergeGroupsToOne: () => void
  closeAllEditors: () => void
  moveTab: (groupId: string, fromIndex: number, toIndex: number) => void
  moveTabToGroup: (
    path: string,
    fromGroupId: string,
    toGroupId: string,
    toIndex?: number
  ) => void
  splitTab: (
    path: string,
    fromGroupId: string,
    direction: Orientation,
    side: SplitSide,
    copy: boolean,
    /** Group the new split lands beside (defaults to `fromGroupId`). Used when
     *  dragging a tab onto a *different* group to split that group. */
    besideGroupId?: string
  ) => void
  splitActiveEditor: (direction: Orientation) => void
  setBranchSizes: (branchId: string, sizes: number[]) => void
  persistLayout: () => void
  setActive: (groupId: string, path: string | null) => void
  setDirty: (path: string, dirty: boolean) => void
  setSaveState: (state: SaveState) => void
  setCachedContent: (path: string, content: string) => void
  applyPathRename: (oldPath: string, newPath: string) => void
  removePathFromState: (path: string) => void

  setSidebarWidth: (w: number) => void
  setTerminalHeight: (h: number) => void
  setTerminalOpen: (open: boolean) => void

  reset: () => void
}

// Module-level in-flight dedup so concurrent hover/expand never double-fetch.
const inflightDirs = new Map<string, Promise<FileObject[]>>()
const inflightContent = new Map<string, Promise<string | null>>()

// Monotonic editor-group id generator. Seeded past any restored ids so a freshly
// created group can never collide with one rehydrated from localStorage.
let groupSeq = 1
const nextGroupId = (): string => `g${++groupSeq}`
const seedGroupSeq = (groups: EditorGroup[]) => {
  for (const g of groups) {
    const n = parseInt(g.id.replace(/^g/, ''), 10)
    if (Number.isFinite(n) && n > groupSeq) groupSeq = n
  }
}

const emptyGroups = (): EditorGroup[] => [{ id: 'g1', tabs: [], activePath: null }]

const mapGroup = (
  groups: EditorGroup[],
  id: string,
  fn: (g: EditorGroup) => EditorGroup
): EditorGroup[] => groups.map((g) => (g.id === id ? fn(g) : g))

/** Active tab fallback when a tab is removed at `removedIdx` from `tabs`. */
const fallbackActive = (
  tabs: OpenTab[],
  removedIdx: number,
  prevActive: string | null,
  removedPath: string
): string | null => {
  if (prevActive !== removedPath) return prevActive
  return tabs[removedIdx]?.path ?? tabs[removedIdx - 1]?.path ?? null
}

// Per-server session persistence (open tabs / active tab / expanded folders).
const stateKey = (id: string) => `vscode:state:${id}`

interface PersistedState {
  groups?: EditorGroup[]
  activeGroupId?: string
  layout?: LayoutNode
  // Legacy single-group shape (migrated on load).
  tabs?: OpenTab[]
  activePath?: string | null
  expanded: Record<string, boolean>
}

const persistState = (s: VscodeState) => {
  if (typeof window === 'undefined' || !s.serverId) return
  try {
    const data: PersistedState = {
      groups: s.groups.map((g) => ({
        ...g,
        tabs: g.tabs.map((t) => ({ ...t, dirty: false })),
      })),
      activeGroupId: s.activeGroupId,
      layout: s.layout,
      expanded: s.expanded,
    }
    window.localStorage.setItem(stateKey(s.serverId), JSON.stringify(data))
  } catch {
    // ignore quota / serialization errors
  }
}

const loadPersisted = (id: string): PersistedState | null => {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(stateKey(id))
    return raw ? (JSON.parse(raw) as PersistedState) : null
  } catch {
    return null
  }
}

/** Build the groups for a server, migrating the legacy single-group shape. */
const restoreGroups = (
  saved: PersistedState | null
): { groups: EditorGroup[]; activeGroupId: string } => {
  if (saved?.groups && saved.groups.length) {
    const groups = saved.groups
      .filter((g) => g && Array.isArray(g.tabs))
      .map((g) => {
        const tabs = g.tabs.map((t) => ({ ...t, dirty: false }))
        const activePath =
          g.activePath && tabs.some((t) => t.path === g.activePath)
            ? g.activePath
            : tabs[tabs.length - 1]?.path ?? null
        return { id: g.id, tabs, activePath }
      })
    if (groups.length) {
      const activeGroupId =
        saved.activeGroupId && groups.some((g) => g.id === saved.activeGroupId)
          ? saved.activeGroupId
          : groups[0].id
      return { groups, activeGroupId }
    }
  }
  if (saved?.tabs && saved.tabs.length) {
    const tabs = saved.tabs.map((t) => ({ ...t, dirty: false }))
    const activePath =
      saved.activePath && tabs.some((t) => t.path === saved.activePath)
        ? saved.activePath
        : tabs[tabs.length - 1]?.path ?? null
    return { groups: [{ id: 'g1', tabs, activePath }], activeGroupId: 'g1' }
  }
  return { groups: emptyGroups(), activeGroupId: 'g1' }
}

const LS_SIDEBAR = 'vscode:sidebarWidth'
const LS_TERMINAL_H = 'vscode:terminalHeight'
const LS_TERMINAL_OPEN = 'vscode:terminalOpen'

const readNumber = (key: string, fallback: number): number => {
  if (typeof window === 'undefined') return fallback
  const raw = window.localStorage.getItem(key)
  const n = raw != null ? parseInt(raw, 10) : NaN
  return Number.isFinite(n) ? n : fallback
}

const readBool = (key: string, fallback: boolean): boolean => {
  if (typeof window === 'undefined') return fallback
  const raw = window.localStorage.getItem(key)
  return raw == null ? fallback : raw === 'true'
}

export const useVscodeStore = create<VscodeState>((set, get) => ({
  serverId: null,

  expanded: { '/': true },
  dirCache: {},
  loadingDirs: {},
  contentCache: {},

  groups: emptyGroups(),
  activeGroupId: 'g1',
  layout: makeLeaf('g1'),

  saveState: 'idle',

  sidebarWidth: readNumber(LS_SIDEBAR, 260),
  terminalHeight: readNumber(LS_TERMINAL_H, 240),
  terminalOpen: readBool(LS_TERMINAL_OPEN, true),

  setServerId: (id) => {
    const current = get().serverId
    if (current === id) return
    // Switching servers: wipe transient caches, then restore the saved session.
    inflightDirs.clear()
    inflightContent.clear()
    const saved = loadPersisted(id)
    const { groups, activeGroupId } = restoreGroups(saved)
    seedGroupSeq(groups)
    if (saved?.layout) seedBranchSeq(saved.layout)
    const layout = reconcileLayout(saved?.layout ?? null, groups.map((g) => g.id))
    set({
      serverId: id,
      expanded: saved?.expanded ?? { '/': true },
      dirCache: {},
      loadingDirs: {},
      contentCache: {},
      groups,
      activeGroupId,
      layout,
      saveState: 'idle',
    })
  },

  loadDir: async (path, force = false) => {
    const { serverId, dirCache } = get()
    if (!serverId) return []
    if (!force && dirCache[path]) return dirCache[path]

    const key = `${serverId}:${path}`
    if (!force && inflightDirs.has(key)) return inflightDirs.get(key)!

    set((s) => ({ loadingDirs: { ...s.loadingDirs, [path]: true } }))

    const promise = loadDirectory(serverId, path)
      .then((data) => {
        set((s) => ({
          dirCache: { ...s.dirCache, [path]: data },
          loadingDirs: { ...s.loadingDirs, [path]: false },
        }))
        return data
      })
      .catch(() => {
        set((s) => ({
          dirCache: { ...s.dirCache, [path]: [] },
          loadingDirs: { ...s.loadingDirs, [path]: false },
        }))
        return [] as FileObject[]
      })
      .finally(() => {
        inflightDirs.delete(key)
      })

    inflightDirs.set(key, promise)
    return promise
  },

  prefetchDir: (path) => {
    const { dirCache, loadingDirs, serverId } = get()
    if (!serverId || dirCache[path] || loadingDirs[path]) return
    if (inflightDirs.has(`${serverId}:${path}`)) return
    void get().loadDir(path)
  },

  prefetchContent: (path) => {
    const { serverId, contentCache } = get()
    if (!serverId || contentCache[path] !== undefined) return
    const key = `${serverId}:${path}`
    if (inflightContent.has(key)) return

    const promise = getFileContents(serverId, path, false, true)
      .then((content) => {
        set((s) => ({ contentCache: { ...s.contentCache, [path]: content } }))
        return content
      })
      .catch(() => null)
      .finally(() => {
        inflightContent.delete(key)
      })

    inflightContent.set(key, promise)
  },

  toggleExpanded: (path) => {
    const open = !get().expanded[path]
    set((s) => ({ expanded: { ...s.expanded, [path]: open } }))
    if (open) get().prefetchDir(path)
    persistState(get())
  },

  setExpanded: (path, value) => {
    set((s) => ({ expanded: { ...s.expanded, [path]: value } }))
    persistState(get())
  },

  invalidateDir: (path) => {
    if (get().serverId) inflightDirs.delete(`${get().serverId}:${path}`)
    set((s) => {
      const next = { ...s.dirCache }
      delete next[path]
      return { dirCache: next }
    })
  },

  setActiveGroup: (groupId) => {
    set((s) =>
      s.groups.some((g) => g.id === groupId) ? { activeGroupId: groupId } : s
    )
    persistState(get())
  },

  openTab: (tab, groupId) => {
    set((s) => {
      const gid =
        groupId && s.groups.some((g) => g.id === groupId)
          ? groupId
          : s.activeGroupId
      const groups = mapGroup(s.groups, gid, (g) => {
        if (g.tabs.some((t) => t.path === tab.path))
          return { ...g, activePath: tab.path }
        return {
          ...g,
          tabs: [...g.tabs, { ...tab, dirty: false }],
          activePath: tab.path,
        }
      })
      return { groups, activeGroupId: gid }
    })
    persistState(get())
  },

  openTabInNewGroup: (tab, besideGroupId, direction, side) => {
    set((s) => {
      const id = nextGroupId()
      const groups = [
        ...s.groups,
        { id, tabs: [{ ...tab, dirty: false }], activePath: tab.path },
      ]
      const layout = insertBeside(s.layout, besideGroupId, id, direction, side)
      return { groups, activeGroupId: id, layout }
    })
    persistState(get())
  },

  openSettings: (groupId) => {
    const settingsTab: OpenTab = {
      path: SETTINGS_PATH,
      name: 'Settings',
      mimetype: '',
      editable: false,
      isImage: false,
      dirty: false,
    }
    set((s) => {
      const gid =
        groupId && s.groups.some((g) => g.id === groupId)
          ? groupId
          : s.activeGroupId
      const groups = mapGroup(s.groups, gid, (g) => {
        if (g.tabs.some((t) => t.path === SETTINGS_PATH))
          return { ...g, activePath: SETTINGS_PATH }
        return { ...g, tabs: [...g.tabs, settingsTab], activePath: SETTINGS_PATH }
      })
      return { groups, activeGroupId: gid }
    })
    persistState(get())
  },

  closeTab: (groupId, path) => {
    set((s) => {
      const group = s.groups.find((g) => g.id === groupId)
      if (!group) return s
      const idx = group.tabs.findIndex((t) => t.path === path)
      if (idx === -1) return s
      const tabs = group.tabs.filter((t) => t.path !== path)
      // Closing the last tab of a non-final group removes the group entirely.
      if (tabs.length === 0 && s.groups.length > 1) {
        const groups = s.groups.filter((g) => g.id !== groupId)
        const layout = reconcileLayout(s.layout, groups.map((g) => g.id))
        let activeGroupId = s.activeGroupId
        if (activeGroupId === groupId) activeGroupId = groups[0].id
        return { groups, layout, activeGroupId }
      }
      const activePath = fallbackActive(tabs, idx, group.activePath, path)
      return {
        groups: mapGroup(s.groups, groupId, (g) => ({ ...g, tabs, activePath })),
      }
    })
    persistState(get())
  },

  closeOtherTabs: (groupId, path) => {
    set((s) => ({
      groups: mapGroup(s.groups, groupId, (g) => ({
        ...g,
        tabs: g.tabs.filter((t) => t.path === path),
        activePath: path,
      })),
    }))
    persistState(get())
  },

  closeGroup: (groupId) => {
    set((s) => {
      if (s.groups.length <= 1) return s
      if (!s.groups.some((g) => g.id === groupId)) return s
      const groups = s.groups.filter((g) => g.id !== groupId)
      const layout = reconcileLayout(s.layout, groups.map((g) => g.id))
      let activeGroupId = s.activeGroupId
      if (activeGroupId === groupId) activeGroupId = groups[0].id
      return { groups, layout, activeGroupId }
    })
    persistState(get())
  },

  mergeGroupsToOne: () => {
    set((s) => {
      if (s.groups.length <= 1) return s
      const seen = new Set<string>()
      const tabs: OpenTab[] = []
      for (const g of s.groups) {
        for (const t of g.tabs) {
          if (!seen.has(t.path)) {
            seen.add(t.path)
            tabs.push(t)
          }
        }
      }
      const activeGroup = s.groups.find((g) => g.id === s.activeGroupId)
      const activePath =
        activeGroup?.activePath && seen.has(activeGroup.activePath)
          ? activeGroup.activePath
          : tabs[tabs.length - 1]?.path ?? null
      const id = s.groups[0].id
      return {
        groups: [{ id, tabs, activePath }],
        activeGroupId: id,
        layout: makeLeaf(id),
      }
    })
    persistState(get())
  },

  closeAllEditors: () => {
    set((s) => {
      const id = s.groups[0]?.id ?? 'g1'
      return {
        groups: [{ id, tabs: [], activePath: null }],
        activeGroupId: id,
        layout: makeLeaf(id),
      }
    })
    persistState(get())
  },

  moveTab: (groupId, fromIndex, toIndex) => {
    set((s) => {
      const group = s.groups.find((g) => g.id === groupId)
      if (!group) return s
      const len = group.tabs.length
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= len ||
        toIndex >= len
      )
        return s
      const tabs = [...group.tabs]
      const [moved] = tabs.splice(fromIndex, 1)
      tabs.splice(toIndex, 0, moved)
      return { groups: mapGroup(s.groups, groupId, (g) => ({ ...g, tabs })) }
    })
    persistState(get())
  },

  moveTabToGroup: (path, fromGroupId, toGroupId, toIndex) => {
    if (fromGroupId === toGroupId) return
    set((s) => {
      const from = s.groups.find((g) => g.id === fromGroupId)
      const to = s.groups.find((g) => g.id === toGroupId)
      if (!from || !to) return s
      const srcIdx = from.tabs.findIndex((t) => t.path === path)
      if (srcIdx === -1) return s
      const tab = from.tabs[srcIdx]
      const srcTabs = from.tabs.filter((_, i) => i !== srcIdx)
      const srcActive = fallbackActive(srcTabs, srcIdx, from.activePath, path)

      let toTabs = to.tabs
      if (!to.tabs.some((t) => t.path === path)) {
        toTabs = [...to.tabs]
        const at =
          toIndex == null
            ? toTabs.length
            : Math.max(0, Math.min(toIndex, toTabs.length))
        toTabs.splice(at, 0, { ...tab })
      }

      let groups = s.groups.map((g) => {
        if (g.id === fromGroupId) return { ...g, tabs: srcTabs, activePath: srcActive }
        if (g.id === toGroupId) return { ...g, tabs: toTabs, activePath: path }
        return g
      })
      let layout = s.layout
      let activeGroupId = toGroupId
      if (srcTabs.length === 0 && groups.length > 1) {
        groups = groups.filter((g) => g.id !== fromGroupId)
        layout = reconcileLayout(layout, groups.map((g) => g.id))
        if (activeGroupId === fromGroupId) activeGroupId = groups[0].id
      }
      return { groups, layout, activeGroupId }
    })
    persistState(get())
  },

  splitTab: (path, fromGroupId, direction, side, copy, besideGroupId) => {
    set((s) => {
      const from = s.groups.find((g) => g.id === fromGroupId)
      if (!from) return s
      const srcIdx = from.tabs.findIndex((t) => t.path === path)
      if (srcIdx === -1) return s
      const tab = from.tabs[srcIdx]

      const beside =
        besideGroupId && s.groups.some((g) => g.id === besideGroupId)
          ? besideGroupId
          : fromGroupId

      const id = nextGroupId()
      let groups = [
        ...s.groups,
        { id, tabs: [{ ...tab }], activePath: path },
      ]
      let layout = insertBeside(s.layout, beside, id, direction, side)

      if (!copy) {
        const srcTabs = from.tabs.filter((_, i) => i !== srcIdx)
        const srcActive = fallbackActive(srcTabs, srcIdx, from.activePath, path)
        groups = groups.map((g) =>
          g.id === fromGroupId ? { ...g, tabs: srcTabs, activePath: srcActive } : g
        )
        // Moving the only tab out empties the source group → drop it.
        if (srcTabs.length === 0) {
          groups = groups.filter((g) => g.id !== fromGroupId)
          layout = reconcileLayout(layout, groups.map((g) => g.id))
        }
      }
      return { groups, layout, activeGroupId: id }
    })
    persistState(get())
  },

  splitActiveEditor: (direction) => {
    const s = get()
    const g = s.groups.find((x) => x.id === s.activeGroupId)
    if (!g || !g.activePath) return
    get().splitTab(g.activePath, g.id, direction, 'after', true)
  },

  setBranchSizes: (branchId, sizes) =>
    set((s) => ({ layout: setSizesIn(s.layout, branchId, sizes) })),

  persistLayout: () => persistState(get()),

  setActive: (groupId, path) => {
    set((s) => ({
      groups: mapGroup(s.groups, groupId, (g) => ({ ...g, activePath: path })),
      activeGroupId: s.groups.some((g) => g.id === groupId)
        ? groupId
        : s.activeGroupId,
    }))
    persistState(get())
  },

  setDirty: (path, dirty) =>
    set((s) => {
      let changed = false
      const groups = s.groups.map((g) => {
        if (!g.tabs.some((t) => t.path === path && t.dirty !== dirty)) return g
        changed = true
        return {
          ...g,
          tabs: g.tabs.map((t) => (t.path === path ? { ...t, dirty } : t)),
        }
      })
      return changed ? { groups } : s
    }),

  setSaveState: (state) => set({ saveState: state }),

  setCachedContent: (path, content) =>
    set((s) => ({ contentCache: { ...s.contentCache, [path]: content } })),

  applyPathRename: (oldPath, newPath) => {
    set((s) => {
      const remap = (p: string): string => {
        if (p === oldPath) return newPath
        if (p.startsWith(oldPath + '/')) return newPath + p.slice(oldPath.length)
        return p
      }

      const groups = s.groups.map((g) => ({
        ...g,
        tabs: g.tabs.map((t) => {
          const np = remap(t.path)
          return np === t.path ? t : { ...t, path: np, name: basenamePath(np) }
        }),
        activePath: g.activePath ? remap(g.activePath) : null,
      }))

      const contentCache: Record<string, string> = {}
      for (const [p, c] of Object.entries(s.contentCache)) {
        contentCache[remap(p)] = c
      }

      const expanded: Record<string, boolean> = {}
      for (const [p, v] of Object.entries(s.expanded)) {
        expanded[remap(p)] = v
      }

      return { groups, contentCache, expanded }
    })
    persistState(get())
  },

  removePathFromState: (path) => {
    set((s) => {
      const affected = (p: string) => p === path || p.startsWith(path + '/')
      let groups = s.groups.map((g) => {
        const tabs = g.tabs.filter((t) => !affected(t.path))
        let activePath = g.activePath
        if (activePath && affected(activePath))
          activePath = tabs.length ? tabs[tabs.length - 1].path : null
        return { ...g, tabs, activePath }
      })
      // Drop emptied groups (but always keep at least one).
      const nonEmpty = groups.filter((g) => g.tabs.length > 0)
      if (nonEmpty.length > 0 && nonEmpty.length < groups.length) {
        groups = nonEmpty
      } else if (nonEmpty.length === 0) {
        groups = [{ ...groups[0], tabs: [], activePath: null }]
      }
      let activeGroupId = s.activeGroupId
      if (!groups.some((g) => g.id === activeGroupId)) activeGroupId = groups[0].id
      const layout = reconcileLayout(s.layout, groups.map((g) => g.id))

      const contentCache = { ...s.contentCache }
      for (const p of Object.keys(contentCache)) {
        if (affected(p)) delete contentCache[p]
      }
      return { groups, activeGroupId, layout, contentCache }
    })
    persistState(get())
  },

  setSidebarWidth: (w) => {
    const clamped = Math.max(160, Math.min(640, Math.round(w)))
    if (typeof window !== 'undefined')
      window.localStorage.setItem(LS_SIDEBAR, String(clamped))
    set({ sidebarWidth: clamped })
  },

  setTerminalHeight: (h) => {
    const clamped = Math.max(80, Math.min(800, Math.round(h)))
    if (typeof window !== 'undefined')
      window.localStorage.setItem(LS_TERMINAL_H, String(clamped))
    set({ terminalHeight: clamped })
  },

  setTerminalOpen: (open) => {
    if (typeof window !== 'undefined')
      window.localStorage.setItem(LS_TERMINAL_OPEN, String(open))
    set({ terminalOpen: open })
  },

  reset: () => {
    inflightDirs.clear()
    inflightContent.clear()
    set({
      expanded: { '/': true },
      dirCache: {},
      loadingDirs: {},
      contentCache: {},
      groups: emptyGroups(),
      activeGroupId: 'g1',
      layout: makeLeaf('g1'),
      saveState: 'idle',
    })
  },
}))
