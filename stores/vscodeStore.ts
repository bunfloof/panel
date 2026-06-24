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

export interface OpenTab {
  path: string
  name: string
  mimetype: string
  editable: boolean
  isImage: boolean
  dirty: boolean
}

interface VscodeState {
  serverId: string | null

  // File tree state
  expanded: Record<string, boolean>
  dirCache: Record<string, FileObject[]>
  loadingDirs: Record<string, boolean>
  contentCache: Record<string, string>

  // Editor tabs
  tabs: OpenTab[]
  activePath: string | null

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

  openTab: (tab: Omit<OpenTab, 'dirty'>) => void
  openSettings: () => void
  closeTab: (path: string) => void
  closeOtherTabs: (path: string) => void
  moveTab: (fromIndex: number, toIndex: number) => void
  setActive: (path: string | null) => void
  setDirty: (path: string, dirty: boolean) => void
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

  tabs: [],
  activePath: null,

  sidebarWidth: readNumber(LS_SIDEBAR, 260),
  terminalHeight: readNumber(LS_TERMINAL_H, 240),
  terminalOpen: readBool(LS_TERMINAL_OPEN, true),

  setServerId: (id) => {
    const current = get().serverId
    if (current === id) return
    // Switching servers: wipe everything tied to the previous server.
    inflightDirs.clear()
    inflightContent.clear()
    set({
      serverId: id,
      expanded: { '/': true },
      dirCache: {},
      loadingDirs: {},
      contentCache: {},
      tabs: [],
      activePath: null,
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
  },

  setExpanded: (path, value) =>
    set((s) => ({ expanded: { ...s.expanded, [path]: value } })),

  invalidateDir: (path) => {
    if (get().serverId) inflightDirs.delete(`${get().serverId}:${path}`)
    set((s) => {
      const next = { ...s.dirCache }
      delete next[path]
      return { dirCache: next }
    })
  },

  openTab: (tab) => {
    set((s) => {
      if (s.tabs.some((t) => t.path === tab.path)) {
        return { activePath: tab.path }
      }
      return {
        tabs: [...s.tabs, { ...tab, dirty: false }],
        activePath: tab.path,
      }
    })
  },

  closeTab: (path) => {
    set((s) => {
      const idx = s.tabs.findIndex((t) => t.path === path)
      if (idx === -1) return s
      const tabs = s.tabs.filter((t) => t.path !== path)
      let activePath = s.activePath
      if (s.activePath === path) {
        const fallback = tabs[idx] || tabs[idx - 1] || null
        activePath = fallback ? fallback.path : null
      }
      return { tabs, activePath }
    })
  },

  openSettings: () => {
    set((s) => {
      if (s.tabs.some((t) => t.path === SETTINGS_PATH)) {
        return { activePath: SETTINGS_PATH }
      }
      return {
        tabs: [
          ...s.tabs,
          {
            path: SETTINGS_PATH,
            name: 'Settings',
            mimetype: '',
            editable: false,
            isImage: false,
            dirty: false,
          },
        ],
        activePath: SETTINGS_PATH,
      }
    })
  },

  closeOtherTabs: (path) => {
    set((s) => ({
      tabs: s.tabs.filter((t) => t.path === path),
      activePath: path,
    }))
  },

  moveTab: (fromIndex, toIndex) => {
    set((s) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= s.tabs.length ||
        toIndex >= s.tabs.length
      )
        return s
      const tabs = [...s.tabs]
      const [moved] = tabs.splice(fromIndex, 1)
      tabs.splice(toIndex, 0, moved)
      return { tabs }
    })
  },

  setActive: (path) => set({ activePath: path }),

  setDirty: (path, dirty) =>
    set((s) => {
      const tab = s.tabs.find((t) => t.path === path)
      if (!tab || tab.dirty === dirty) return s
      return {
        tabs: s.tabs.map((t) => (t.path === path ? { ...t, dirty } : t)),
      }
    }),

  setCachedContent: (path, content) =>
    set((s) => ({ contentCache: { ...s.contentCache, [path]: content } })),

  applyPathRename: (oldPath, newPath) => {
    set((s) => {
      const remap = (p: string): string => {
        if (p === oldPath) return newPath
        if (p.startsWith(oldPath + '/')) return newPath + p.slice(oldPath.length)
        return p
      }

      const tabs = s.tabs.map((t) => {
        const np = remap(t.path)
        return np === t.path ? t : { ...t, path: np, name: basenamePath(np) }
      })

      const contentCache: Record<string, string> = {}
      for (const [p, c] of Object.entries(s.contentCache)) {
        contentCache[remap(p)] = c
      }

      const expanded: Record<string, boolean> = {}
      for (const [p, v] of Object.entries(s.expanded)) {
        expanded[remap(p)] = v
      }

      return {
        tabs,
        activePath: s.activePath ? remap(s.activePath) : null,
        contentCache,
        expanded,
      }
    })
  },

  removePathFromState: (path) => {
    set((s) => {
      const affected = (p: string) => p === path || p.startsWith(path + '/')
      const tabs = s.tabs.filter((t) => !affected(t.path))
      let activePath = s.activePath
      if (activePath && affected(activePath)) {
        activePath = tabs.length ? tabs[tabs.length - 1].path : null
      }
      const contentCache = { ...s.contentCache }
      for (const p of Object.keys(contentCache)) {
        if (affected(p)) delete contentCache[p]
      }
      return { tabs, activePath, contentCache }
    })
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
      tabs: [],
      activePath: null,
    })
  },
}))
