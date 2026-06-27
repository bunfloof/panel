/**
 * Shared Monaco model registry.
 *
 * With split editors a single file can be displayed in more than one editor
 * group at once. Monaco models are keyed by URI, so both panes attach to the
 * *same* model and edits stay in sync — but the model's lifecycle (change
 * listener, autosave timer, baseline-for-dirty tracking, disposal) must live
 * outside any single React component instance. This module owns all of that so
 * panes only ever attach/detach an editor to an already-managed model.
 *
 * It also keeps open files in sync with the server, which has final authority:
 * if a file is gone the tab is closed (edits discarded), and if the server copy
 * is newer than what we loaded, the editor is reset to it. This prevents stale
 * autosaves from resurrecting deleted files or clobbering newer server content.
 */
import type { Monaco } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import {
  useVscodeStore,
  SETTINGS_PATH,
  dirnamePath,
  basenamePath,
} from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import {
  saveFileContents,
  getFileContents,
  loadDirectory,
  FileObject,
} from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { monacoLanguageFor } from './language'
import { vscError } from './toast'

interface ManagedModel {
  model: MonacoEditor.ITextModel
  /** Saved-to-disk contents; the tab is "dirty" while the model diverges. */
  baseline: string
  /** Server modified time (epoch ms) of the version our baseline is based on. */
  baselineMtime: number
  change: { dispose: () => void }
}

const registry = new Map<string, ManagedModel>()
const autosaveTimers = new Map<string, ReturnType<typeof setTimeout>>()
// Paths with a save in flight — the periodic sync must not reload these, since
// their baseline mtime is briefly stale (a reload would jump the cursor to the
// top and wipe the undo stack, or discard edits typed during the save).
const savingPaths = new Set<string>()

const AUTOSAVE_DELAY = 700
const SAVED_FLASH_MS = 1500

// Briefly show "Saved" in the status bar, then fade back to idle.
let savedFlashTimer: ReturnType<typeof setTimeout> | null = null
const flashSaved = () => {
  useVscodeStore.getState().setSaveState('saved')
  if (savedFlashTimer) clearTimeout(savedFlashTimer)
  savedFlashTimer = setTimeout(() => {
    useVscodeStore.getState().setSaveState('idle')
    savedFlashTimer = null
  }, SAVED_FLASH_MS)
}

const mtimeFromCache = (path: string): number => {
  const fo = useVscodeStore
    .getState()
    .dirCache[dirnamePath(path)]?.find((f) => f.name === basenamePath(path))
  return fo?.modifiedAt?.getTime?.() ?? 0
}

/**
 * Reconcile one open file against a fresh directory listing of its parent:
 *  - gone from the listing  → close the tab everywhere (discard edits)
 *  - server copy is newer   → reset the editor to the server copy (discard edits)
 * Returns what happened so the caller (e.g. save) can react.
 */
async function reconcileAgainstEntries(
  path: string,
  entries: FileObject[]
): Promise<'ok' | 'closed' | 'reloaded'> {
  // A save in flight is about to (re)set this file's baseline; don't race it.
  if (savingPaths.has(path)) return 'ok'

  const fo = entries.find((f) => f.name === basenamePath(path) && f.isFile)
  if (!fo) {
    // Deleted on the server — drop it from every group; the model is disposed
    // by the editor area's disposeUnused effect once it's no longer open.
    useVscodeStore.getState().removePathFromState(path)
    return 'closed'
  }
  const entry = registry.get(path)
  if (!entry) return 'ok'
  const serverMtime = fo.modifiedAt?.getTime?.() ?? 0
  if (serverMtime > entry.baselineMtime) {
    const serverId = useVscodeStore.getState().serverId
    if (!serverId) return 'ok'
    let content: string
    try {
      content = await getFileContents(serverId, path, false, true)
    } catch {
      return 'ok'
    }
    entry.baselineMtime = serverMtime
    // The server still holds exactly what we last saved → nothing external
    // changed (the newer mtime is just our own write). Leave the editor and any
    // edits typed since the save completely untouched; only adopt the mtime.
    if (content === entry.baseline) return 'ok'
    // The server matches the editor exactly (e.g. our own save reflected back) →
    // resync the baseline without setValue, which would reset cursor + undo.
    if (content === entry.model.getValue()) {
      entry.baseline = content
      useVscodeStore.getState().setCachedContent(path, content)
      useVscodeStore.getState().setDirty(path, false)
      return 'ok'
    }
    // Genuine external change → reset to the server copy (server has authority).
    entry.baseline = content
    entry.model.setValue(content)
    useVscodeStore.getState().setCachedContent(path, content)
    useVscodeStore.getState().setDirty(path, false)
    return 'reloaded'
  }
  return 'ok'
}

/**
 * Reconcile a single path. 'unknown' means we couldn't confirm the server state
 * (e.g. a transient listing failure) — callers that mutate (save) must treat it
 * as "do not write" so a blip never resurrects or clobbers a file.
 */
async function reconcileOpenFile(
  path: string
): Promise<'ok' | 'closed' | 'reloaded' | 'unknown'> {
  const serverId = useVscodeStore.getState().serverId
  if (!serverId) return 'unknown'
  const parent = dirnamePath(path)
  let entries: FileObject[] | null = null
  try {
    entries = await loadDirectory(serverId, parent)
  } catch {
    entries = null
  }
  if (entries) return reconcileAgainstEntries(path, entries)

  // Parent listing failed: Pterodactyl errors on a missing/unreadable dir, so
  // check the grandparent to tell "folder deleted" from a transient error.
  if (parent === '/') return 'unknown'
  let grand: FileObject[]
  try {
    grand = await loadDirectory(serverId, dirnamePath(parent))
  } catch {
    return 'unknown'
  }
  const parentGone = !grand.some(
    (f) => f.name === basenamePath(parent) && !f.isFile
  )
  if (parentGone) {
    useVscodeStore.getState().removePathFromState(path)
    return 'closed'
  }
  return 'unknown'
}

let reconcileRunning = false
/** Reconcile every open file with the server (one listing per parent dir). */
export async function reconcileOpenFiles(): Promise<void> {
  if (reconcileRunning) return
  const store = useVscodeStore.getState()
  if (!store.serverId) return
  const serverId = store.serverId
  reconcileRunning = true
  try {
    const paths = new Set<string>()
    for (const g of store.groups)
      for (const t of g.tabs) if (t.path !== SETTINGS_PATH) paths.add(t.path)

    const byParent = new Map<string, string[]>()
    for (const p of paths) {
      const parent = dirnamePath(p)
      const list = byParent.get(parent)
      if (list) list.push(p)
      else byParent.set(parent, [p])
    }

    for (const [parent, files] of byParent) {
      let entries: FileObject[] | null = null
      try {
        entries = await loadDirectory(serverId, parent)
      } catch {
        entries = null
      }
      if (entries) {
        for (const path of files) await reconcileAgainstEntries(path, entries)
        continue
      }
      // Parent listing failed → if the folder itself is gone, close its files.
      if (parent === '/') continue
      let grand: FileObject[]
      try {
        grand = await loadDirectory(serverId, dirnamePath(parent))
      } catch {
        continue
      }
      const parentGone = !grand.some(
        (f) => f.name === basenamePath(parent) && !f.isFile
      )
      if (parentGone)
        for (const path of files)
          useVscodeStore.getState().removePathFromState(path)
    }
  } finally {
    reconcileRunning = false
  }
}

export async function saveModel(path: string): Promise<void> {
  const entry = registry.get(path)
  const serverId = useVscodeStore.getState().serverId
  if (!entry || !serverId) return
  if (entry.model.getValue() === entry.baseline) return

  if (savedFlashTimer) {
    clearTimeout(savedFlashTimer)
    savedFlashTimer = null
  }
  useVscodeStore.getState().setSaveState('saving')

  // Server has final authority: if it's gone or newer, don't write over it.
  const status = await reconcileOpenFile(path)
  if (status !== 'ok') {
    useVscodeStore.getState().setSaveState('idle')
    return
  }

  const value = entry.model.getValue()
  if (value === entry.baseline) {
    useVscodeStore.getState().setSaveState('idle')
    return
  }

  // Block the periodic sync from reloading this path until its baseline mtime
  // has been refreshed below (otherwise our own write looks like a newer copy).
  savingPaths.add(path)
  try {
    await saveFileContents(serverId, path, value)
    entry.baseline = value
    // Adopt the server's post-save modified time as our new baseline so the
    // next sync doesn't mistake our own write for an external change.
    try {
      const entries = await loadDirectory(serverId, dirnamePath(path))
      const fo = entries.find(
        (f) => f.name === basenamePath(path) && f.isFile
      )
      if (fo) entry.baselineMtime = fo.modifiedAt?.getTime?.() ?? entry.baselineMtime
    } catch {
      // best effort
    }
    useVscodeStore.getState().setCachedContent(path, value)
    useVscodeStore.getState().setDirty(path, false)
    flashSaved()
  } catch (e) {
    useVscodeStore.getState().setSaveState('idle')
    vscError(httpErrorToHuman(e))
  } finally {
    savingPaths.delete(path)
  }
}

/** Get the model for `path`, creating + wiring it up on first use. */
export function ensureModel(
  monaco: Monaco,
  path: string,
  name: string,
  content: string
): MonacoEditor.ITextModel {
  const existing = registry.get(path)
  if (existing) return existing.model

  const uri = monaco.Uri.parse('inmemory://server' + path)
  const model =
    monaco.editor.getModel(uri) ||
    monaco.editor.createModel(content, monacoLanguageFor(name), uri)
  model.updateOptions({ tabSize: useVscodeSettings.getState().tabSize })

  const change = model.onDidChangeContent(() => {
    const entry = registry.get(path)
    if (!entry) return
    const dirty = model.getValue() !== entry.baseline
    useVscodeStore.getState().setDirty(path, dirty)
    if (useVscodeSettings.getState().autoSave && dirty) {
      const existingTimer = autosaveTimers.get(path)
      if (existingTimer) clearTimeout(existingTimer)
      autosaveTimers.set(
        path,
        setTimeout(() => {
          autosaveTimers.delete(path)
          void saveModel(path)
        }, AUTOSAVE_DELAY)
      )
    }
  })

  registry.set(path, {
    model,
    baseline: content,
    baselineMtime: mtimeFromCache(path),
    change,
  })
  return model
}

export function updateAllTabSizes(tabSize: number): void {
  registry.forEach((m) => m.model.updateOptions({ tabSize }))
}

/** Dispose models/timers for paths no longer open in any editor group. */
export function disposeUnused(openPaths: Set<string>): void {
  for (const [path, m] of Array.from(registry.entries())) {
    if (openPaths.has(path)) continue
    const timer = autosaveTimers.get(path)
    if (timer) {
      clearTimeout(timer)
      autosaveTimers.delete(path)
    }
    m.change.dispose()
    m.model.dispose()
    registry.delete(path)
  }
}

export function disposeAllModels(): void {
  autosaveTimers.forEach((t) => clearTimeout(t))
  autosaveTimers.clear()
  registry.forEach((m) => {
    m.change.dispose()
    m.model.dispose()
  })
  registry.clear()
}
