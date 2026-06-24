'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Editor, {
  type OnMount,
  type BeforeMount,
  type Monaco,
} from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { Download, FileQuestion } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { getFileContents, saveFileContents, getFileDownload } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { monacoLanguageFor } from '../lib/language'
import { registerThemes, VSCODE_EDITOR_FONT } from '../lib/themes'
import { vscError } from '../lib/toast'
import { Spinner } from '@/components/ui/spinner'
import SettingsView from './SettingsView'

interface Props {
  serverId: string
}

export default function MonacoEditorPane({ serverId }: Props) {
  const { tabs, activePath, setDirty, setCachedContent } = useVscodeStore(
    useShallow((s) => ({
      tabs: s.tabs,
      activePath: s.activePath,
      setDirty: s.setDirty,
      setCachedContent: s.setCachedContent,
    }))
  )

  const { theme, wordWrap, fontSize, minimap, tabSize, renderWhitespace } =
    useVscodeSettings(
      useShallow((s) => ({
        theme: s.theme,
        wordWrap: s.wordWrap,
        fontSize: s.fontSize,
        minimap: s.minimap,
        tabSize: s.tabSize,
        renderWhitespace: s.renderWhitespace,
      }))
    )

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)
  const modelsRef = useRef<Map<string, MonacoEditor.ITextModel>>(new Map())
  const baselineRef = useRef<Map<string, string>>(new Map())
  const viewStateRef = useRef<Map<string, MonacoEditor.ICodeEditorViewState | null>>(
    new Map()
  )
  const disposablesRef = useRef<Map<string, { dispose: () => void }>>(new Map())
  const autosaveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  )
  const currentPathRef = useRef<string | null>(null)
  const [ready, setReady] = useState(false)

  const activeTab = tabs.find((t) => t.path === activePath) || null
  const isSettings = activeTab?.path === SETTINGS_PATH
  const showEditor = !!activeTab && activeTab.editable && !activeTab.isImage

  // Reactive: re-render (and re-run model effect) when the active file's
  // content arrives in the cache. This is what fixes the stuck spinner.
  const activeContent = useVscodeStore((s) =>
    activeTab && showEditor ? s.contentCache[activeTab.path] : undefined
  )

  const saveModel = useCallback(
    async (path: string) => {
      const model = modelsRef.current.get(path)
      if (!model) return
      const value = model.getValue()
      if (value === baselineRef.current.get(path)) return
      try {
        await saveFileContents(serverId, path, value)
        baselineRef.current.set(path, value)
        setCachedContent(path, value)
        setDirty(path, false)
      } catch (e) {
        vscError(httpErrorToHuman(e))
      }
    },
    [serverId, setCachedContent, setDirty]
  )

  const saveRef = useRef(saveModel)
  saveRef.current = saveModel

  const beforeMount: BeforeMount = (monaco) => {
    registerThemes(monaco)
  }

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    editor.addAction({
      id: 'ptero-save',
      label: 'Save File',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => {
        if (currentPathRef.current) void saveRef.current(currentPathRef.current)
      },
    })
    setReady(true)
  }

  // Apply the selected theme.
  useEffect(() => {
    if (monacoRef.current && ready) monacoRef.current.editor.setTheme(theme)
  }, [theme, ready])

  // Toolbar "Save" button.
  useEffect(() => {
    const handler = () => {
      if (currentPathRef.current) void saveRef.current(currentPathRef.current)
    }
    document.addEventListener('vscode:save', handler)
    return () => document.removeEventListener('vscode:save', handler)
  }, [])

  // Keep tab size in sync across all open models.
  useEffect(() => {
    modelsRef.current.forEach((m) => m.updateOptions({ tabSize }))
  }, [tabSize])

  // Ensure a model exists for the active editable tab and switch to it.
  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || !ready) return
    if (!activeTab || !showEditor) {
      if (currentPathRef.current) {
        viewStateRef.current.set(currentPathRef.current, editor.saveViewState())
      }
      return
    }

    const path = activeTab.path
    if (activeContent === undefined) {
      getFileContents(serverId, path, false)
        .then((c) => setCachedContent(path, c))
        .catch((e) => vscError(httpErrorToHuman(e)))
      return
    }

    let model = modelsRef.current.get(path)
    if (!model) {
      const uri = monaco.Uri.parse('inmemory://server' + path)
      model =
        monaco.editor.getModel(uri) ||
        monaco.editor.createModel(
          activeContent,
          monacoLanguageFor(activeTab.name),
          uri
        )
      model.updateOptions({ tabSize: useVscodeSettings.getState().tabSize })
      modelsRef.current.set(path, model)
      baselineRef.current.set(path, activeContent)
      const d = model.onDidChangeContent(() => {
        const m = modelsRef.current.get(path)
        if (!m) return
        const dirty = m.getValue() !== baselineRef.current.get(path)
        useVscodeStore.getState().setDirty(path, dirty)
        // Debounced auto-save.
        if (useVscodeSettings.getState().autoSave && dirty) {
          const timers = autosaveTimers.current
          const existing = timers.get(path)
          if (existing) clearTimeout(existing)
          timers.set(
            path,
            setTimeout(() => {
              timers.delete(path)
              void saveRef.current(path)
            }, 700)
          )
        }
      })
      disposablesRef.current.set(path, d)
    }

    if (editor.getModel() !== model) {
      if (currentPathRef.current && currentPathRef.current !== path) {
        viewStateRef.current.set(currentPathRef.current, editor.saveViewState())
      }
      editor.setModel(model)
      const vs = viewStateRef.current.get(path)
      if (vs) editor.restoreViewState(vs)
    }
    currentPathRef.current = path
    editor.focus()
  }, [activeTab, showEditor, ready, serverId, setCachedContent, activeContent])

  // Dispose models for tabs that were closed.
  useEffect(() => {
    const openPaths = new Set(tabs.map((t) => t.path))
    for (const path of Array.from(modelsRef.current.keys())) {
      if (!openPaths.has(path)) {
        const timer = autosaveTimers.current.get(path)
        if (timer) {
          clearTimeout(timer)
          autosaveTimers.current.delete(path)
        }
        disposablesRef.current.get(path)?.dispose()
        disposablesRef.current.delete(path)
        modelsRef.current.get(path)?.dispose()
        modelsRef.current.delete(path)
        baselineRef.current.delete(path)
        viewStateRef.current.delete(path)
        if (currentPathRef.current === path) currentPathRef.current = null
      }
    }
  }, [tabs])

  useEffect(() => {
    const timers = autosaveTimers.current
    const disposables = disposablesRef.current
    const models = modelsRef.current
    return () => {
      timers.forEach((t) => clearTimeout(t))
      disposables.forEach((d) => d.dispose())
      models.forEach((m) => m.dispose())
      timers.clear()
      disposables.clear()
      models.clear()
    }
  }, [])

  const loadingContent = showEditor && activeTab && activeContent === undefined

  return (
    <div className="relative h-full w-full bg-[var(--vsc-bg)]">
      {/* Hide (don't unmount) the editor when previewing an image / settings so
          the previous file's minimap & content can't bleed through. */}
      <div
        className="absolute inset-0"
        style={{ display: showEditor ? 'block' : 'none' }}
      >
        <Editor
          beforeMount={beforeMount}
          onMount={onMount}
          theme={theme}
          options={{
            fontSize,
            fontFamily: VSCODE_EDITOR_FONT,
            lineHeight: Math.round(fontSize * 1.5),
            minimap: { enabled: minimap },
            wordWrap,
            renderWhitespace,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            automaticLayout: true,
            tabSize,
            fixedOverflowWidgets: true,
            padding: { top: 4 },
          }}
        />
      </div>

      {isSettings && <SettingsView />}

      {!activeTab && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[var(--vsc-bg)] text-[var(--vsc-fg-muted)]">
          <FileQuestion className="h-10 w-10" />
          <p className="text-sm">Select a file from the explorer to start editing.</p>
        </div>
      )}

      {activeTab && activeTab.isImage && (
        <ImagePreview serverId={serverId} path={activeTab.path} />
      )}

      {activeTab && !isSettings && !activeTab.editable && !activeTab.isImage && (
        <BinaryPreview serverId={serverId} path={activeTab.path} name={activeTab.name} />
      )}

      {loadingContent && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--vsc-bg)]">
          <Spinner size="lg" className="text-[var(--vsc-fg-muted)]" />
        </div>
      )}
    </div>
  )
}

function ImagePreview({ serverId, path }: { serverId: string; path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    setUrl(null)
    setError(false)
    getFileDownload(serverId, path)
      .then((u) => active && setUrl(u))
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [serverId, path])

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-auto bg-[var(--vsc-bg)] p-4">
      {error ? (
        <p className="text-sm text-[var(--vsc-fg-muted)]">Failed to load image.</p>
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={path}
          className="max-h-full max-w-full object-contain"
          style={{
            background:
              'repeating-conic-gradient(#2a2a2a 0% 25%, #1e1e1e 0% 50%) 50% / 20px 20px',
          }}
        />
      ) : (
        <Spinner size="lg" className="text-[var(--vsc-fg-muted)]" />
      )}
    </div>
  )
}

function BinaryPreview({
  serverId,
  path,
  name,
}: {
  serverId: string
  path: string
  name: string
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--vsc-bg)] text-[var(--vsc-fg-muted)]">
      <FileQuestion className="h-10 w-10" />
      <p className="text-sm">
        <span className="text-[var(--vsc-fg)]">{name}</span> can&apos;t be opened
        in the editor.
      </p>
      <button
        onClick={async () => {
          try {
            const url = await getFileDownload(serverId, path)
            window.open(url, '_blank')
          } catch (e) {
            vscError(httpErrorToHuman(e))
          }
        }}
        className="flex cursor-pointer items-center gap-2 rounded-sm bg-[var(--vsc-accent)] px-3 py-1.5 text-sm text-[var(--vsc-accent-fg)] hover:opacity-90"
      >
        <Download className="h-4 w-4" />
        Download
      </button>
    </div>
  )
}
