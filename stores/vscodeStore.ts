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

export interface OpenTab {
  path: string
  name: string
  mimetype: string
  editable: boolean
  isImage: boolean
  dirty: boolean
}

/** An editor group is one column of the split editor: its own tab strip + active tab. */
export interface EditorGroup {
  id: string
  tabs: OpenTab[]
  activePath: string | null
}

interface VscodeState {
  serverId: string | null

  // File tree state
  expanded: Record<string, boolean>
  dirCache: Record<string, FileObject[]>
  loadingDirs: Record<string, boolean>
  contentCache: Record<string, string>

  // Editor groups (split editors). There is always at least one group.
  groups: EditorGroup[]
  activeGroupId: string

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
    side: 'left' | 'right'
  ) => void
  openSettings: (groupId?: string) => void
  closeTab: (groupId: string, path: string) => void
  closeOtherTabs: (groupId: string, path: string) => void
  closeGroup: (groupId: string) => void
  moveTab: (groupId: string, fromIndex: number, toIndex: number) => void
  moveTabToGroup: (
    path: string,
    fromGroupId: string,
    toGroupId: string,
    toIndex?: number
  ) => void
  splitTabToSide: (
    path: string,
    fromGroupId: string,
    side: 'left' | 'right',
    copy: boolean
  ) => void
  splitActiveEditor: () => void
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

/** Drop any empty groups, but always keep at least one group alive. */
const pruneEmptyGroups = (
  groups: EditorGroup[],
  activeGroupId: string
): { groups: EditorGroup[]; activeGroupId: string } => {
  const nonEmpty = groups.filter((g) => g.tabs.length > 0)
  let next: EditorGroup[]
  if (nonEmpty.length === 0) {
    next = [{ ...groups[0], tabs: [], activePath: null }]
  } else {
    next = nonEmpty
  }
  const active = next.some((g) => g.id === activeGroupId)
    ? activeGroupId
    : next[0].id
  return { groups: next, activeGroupId: active }
}

// Per-server session persistence (open tabs / active tab / expanded folders).
const stateKey = (id: string) => `vscode:state:${id}`

interface PersistedState {
  groups?: EditorGroup[]
  activeGroupId?: string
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

/** Build the initial group set for a server, migrating the legacy shape. */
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
  // Legacy single-group persisted state.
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
    set({
      serverId: id,
      expanded: saved?.expanded ?? { '/': true },
      dirCache: {},
      loadingDirs: {},
      contentCache: {},
      groups,
      activeGroupId,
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
        // Pterodactyl returns errors for unreadable/empty dirs; treat as empty.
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

    const promise = getFileContents(serverId, path, false)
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
      const gid = groupId && s.groups.some((g) => g.id === groupId)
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

  openTabInNewGroup: (tab, besideGroupId, side) => {
    set((s) => {
      const idx = s.groups.findIndex((g) => g.id === besideGroupId)
      const at = idx === -1 ? s.groups.length : side === 'left' ? idx : idx + 1
      const id = nextGroupId()
      const groups = [...s.groups]
      groups.splice(at, 0, {
        id,
        tabs: [{ ...tab, dirty: false }],
        activePath: tab.path,
      })
      return { groups, activeGroupId: id }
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
      const gid = groupId && s.groups.some((g) => g.id === groupId)
        ? groupId
        : s.activeGroupId
      const groups = mapGroup(s.groups, gid, (g) => {
        if (g.tabs.some((t) => t.path === SETTINGS_PATH))
          return { ...g, activePath: SETTINGS_PATH }
        return {
          ...g,
          tabs: [...g.tabs, settingsTab],
          activePath: SETTINGS_PATH,
        }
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
        const gIdx = s.groups.findIndex((g) => g.id === groupId)
        const groups = s.groups.filter((g) => g.id !== groupId)
        let activeGroupId = s.activeGroupId
        if (activeGroupId === groupId)
          activeGroupId = groups[Math.max(0, gIdx - 1)]?.id ?? groups[0].id
        return { groups, activeGroupId }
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
      const idx = s.groups.findIndex((g) => g.id === groupId)
      if (idx === -1) return s
      const groups = s.groups.filter((g) => g.id !== groupId)
      let activeGroupId = s.activeGroupId
      if (activeGroupId === groupId)
        activeGroupId = groups[Math.max(0, idx - 1)]?.id ?? groups[0].id
      return { groups, activeGroupId }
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
          toIndex == null ? toTabs.length : Math.max(0, Math.min(toIndex, toTabs.length))
        toTabs.splice(at, 0, { ...tab })
      }

      let groups = s.groups.map((g) => {
        if (g.id === fromGroupId) return { ...g, tabs: srcTabs, activePath: srcActive }
        if (g.id === toGroupId) return { ...g, tabs: toTabs, activePath: path }
        return g
      })
      let activeGroupId = toGroupId
      if (srcTabs.length === 0 && groups.length > 1) {
        const gIdx = groups.findIndex((g) => g.id === fromGroupId)
        groups = groups.filter((g) => g.id !== fromGroupId)
        if (activeGroupId === fromGroupId)
          activeGroupId = groups[Math.max(0, gIdx - 1)]?.id ?? groups[0].id
      }
      return { groups, activeGroupId }
    })
    persistState(get())
  },

  splitTabToSide: (path, fromGroupId, side, copy) => {
    set((s) => {
      const fromIdx = s.groups.findIndex((g) => g.id === fromGroupId)
      if (fromIdx === -1) return s
      const from = s.groups[fromIdx]
      const srcIdx = from.tabs.findIndex((t) => t.path === path)
      if (srcIdx === -1) return s
      const tab = from.tabs[srcIdx]

      const id = nextGroupId()
      const newGroup: EditorGroup = {
        id,
        tabs: [{ ...tab }],
        activePath: path,
      }

      let groups = [...s.groups]
      if (!copy) {
        const srcTabs = from.tabs.filter((_, i) => i !== srcIdx)
        const srcActive = fallbackActive(srcTabs, srcIdx, from.activePath, path)
        groups[fromIdx] = { ...from, tabs: srcTabs, activePath: srcActive }
      }
      const at = side === 'left' ? fromIdx : fromIdx + 1
      groups.splice(at, 0, newGroup)

      // A move that empties the source group collapses it back out.
      if (!copy) {
        const src = groups.find((g) => g.id === fromGroupId)
        if (src && src.tabs.length === 0 && groups.length > 1)
          groups = groups.filter((g) => g.id !== fromGroupId)
      }
      return { groups, activeGroupId: id }
    })
    persistState(get())
  },

  splitActiveEditor: () => {
    const s = get()
    const g = s.groups.find((x) => x.id === s.activeGroupId)
    if (!g || !g.activePath) return
    get().splitTabToSide(g.activePath, g.id, 'right', true)
  },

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
      const mapped = s.groups.map((g) => {
        const tabs = g.tabs.filter((t) => !affected(t.path))
        let activePath = g.activePath
        if (activePath && affected(activePath))
          activePath = tabs.length ? tabs[tabs.length - 1].path : null
        return { ...g, tabs, activePath }
      })
      const { groups, activeGroupId } = pruneEmptyGroups(mapped, s.activeGroupId)

      const contentCache = { ...s.contentCache }
      for (const p of Object.keys(contentCache)) {
        if (affected(p)) delete contentCache[p]
      }
      return { groups, activeGroupId, contentCache }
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
      saveState: 'idle',
    })
  },
}))
