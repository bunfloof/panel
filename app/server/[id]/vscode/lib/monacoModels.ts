/**
 * Shared Monaco model registry.
 *
 * With split editors a single file can be displayed in more than one editor
 * group at once. Monaco models are keyed by URI, so both panes attach to the
 * *same* model and edits stay in sync — but the model's lifecycle (change
 * listener, autosave timer, baseline-for-dirty tracking, disposal) must live
 * outside any single React component instance. This module owns all of that so
 * panes only ever attach/detach an editor to an already-managed model.
 */
import type { Monaco } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { useVscodeStore } from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { saveFileContents } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { monacoLanguageFor } from './language'
import { vscError } from './toast'

interface ManagedModel {
  model: MonacoEditor.ITextModel
  /** Saved-to-disk contents; the tab is "dirty" while the model diverges. */
  baseline: string
  change: { dispose: () => void }
}

const registry = new Map<string, ManagedModel>()
const autosaveTimers = new Map<string, ReturnType<typeof setTimeout>>()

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

export async function saveModel(path: string): Promise<void> {
  const entry = registry.get(path)
  const serverId = useVscodeStore.getState().serverId
  if (!entry || !serverId) return
  const value = entry.model.getValue()
  if (value === entry.baseline) return
  if (savedFlashTimer) {
    clearTimeout(savedFlashTimer)
    savedFlashTimer = null
  }
  useVscodeStore.getState().setSaveState('saving')
  try {
    await saveFileContents(serverId, path, value)
    entry.baseline = value
    useVscodeStore.getState().setCachedContent(path, value)
    useVscodeStore.getState().setDirty(path, false)
    flashSaved()
  } catch (e) {
    useVscodeStore.getState().setSaveState('idle')
    vscError(httpErrorToHuman(e))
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

  registry.set(path, { model, baseline: content, change })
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
