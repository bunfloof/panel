'use client'

import React, { useEffect, useRef, useState } from 'react'
import Editor, {
  type OnMount,
  type BeforeMount,
  type Monaco,
} from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { VscDesktopDownload, VscQuestion } from 'react-icons/vsc'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { getFileContents, getFileDownload } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { registerThemes, VSCODE_EDITOR_FONT } from '../lib/themes'
import { vscError } from '../lib/toast'
import { ensureModel, saveModel, updateAllTabSizes } from '../lib/monacoModels'
import { Spinner } from '@/components/ui/spinner'
import SettingsView from './SettingsView'

interface Props {
  serverId: string
  groupId: string
}

export default function MonacoEditorPane({ serverId, groupId }: Props) {
  const { tabs, activePath, isActiveGroup, setCachedContent } = useVscodeStore(
    useShallow((s) => {
      const group = s.groups.find((g) => g.id === groupId)
      return {
        tabs: group?.tabs ?? [],
        activePath: group?.activePath ?? null,
        isActiveGroup: s.activeGroupId === groupId,
        setCachedContent: s.setCachedContent,
      }
    })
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
  const viewStateRef = useRef<Map<string, MonacoEditor.ICodeEditorViewState | null>>(
    new Map()
  )
  const currentPathRef = useRef<string | null>(null)
  const isActiveGroupRef = useRef(isActiveGroup)
  isActiveGroupRef.current = isActiveGroup
  const [ready, setReady] = useState(false)

  const activeTab = tabs.find((t) => t.path === activePath) || null
  const isSettings = activeTab?.path === SETTINGS_PATH
  const showEditor = !!activeTab && activeTab.editable && !activeTab.isImage

  // Reactive: re-render (and re-run the model effect) when the active file's
  // content arrives in the cache. This is what fixes the stuck spinner.
  const activeContent = useVscodeStore((s) =>
    activeTab && showEditor ? s.contentCache[activeTab.path] : undefined
  )

  const beforeMount: BeforeMount = (monaco) => {
    registerThemes(monaco)
  }

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    // Clicking into this editor makes its group the active one.
    editor.onDidFocusEditorText(() => {
      useVscodeStore.getState().setActiveGroup(groupId)
    })
    editor.addAction({
      id: 'ptero-save',
      label: 'Save File',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => {
        if (currentPathRef.current) void saveModel(currentPathRef.current)
      },
    })
    setReady(true)
  }

  // Apply the selected theme (Monaco themes are global, but harmless per-pane).
  useEffect(() => {
    if (monacoRef.current && ready) monacoRef.current.editor.setTheme(theme)
  }, [theme, ready])

  // Toolbar "Save" button — only the active group reacts.
  useEffect(() => {
    const handler = () => {
      if (isActiveGroupRef.current && currentPathRef.current)
        void saveModel(currentPathRef.current)
    }
    document.addEventListener('vscode:save', handler)
    return () => document.removeEventListener('vscode:save', handler)
  }, [])

  // Edit / Selection / View menu commands, routed to the active group's editor.
  useEffect(() => {
    const handler = (e: Event) => {
      if (!isActiveGroupRef.current) return
      const editor = editorRef.current
      const action = (e as CustomEvent).detail?.action as string | undefined
      if (!editor || !action) return
      editor.focus()
      const act = editor.getAction(action)
      if (act) act.run()
      else editor.trigger('menubar', action, null)
    }
    document.addEventListener('vscode:editor-action', handler)
    return () => document.removeEventListener('vscode:editor-action', handler)
  }, [])

  // Keep tab size in sync across all open models.
  useEffect(() => {
    updateAllTabSizes(tabSize)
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
      getFileContents(serverId, path, false, true)
        .then((c) => setCachedContent(path, c))
        .catch((e) => vscError(httpErrorToHuman(e)))
      return
    }

    const model = ensureModel(monaco, path, activeTab.name, activeContent)

    if (editor.getModel() !== model) {
      if (currentPathRef.current && currentPathRef.current !== path) {
        viewStateRef.current.set(currentPathRef.current, editor.saveViewState())
      }
      editor.setModel(model)
      const vs = viewStateRef.current.get(path)
      if (vs) editor.restoreViewState(vs)
    }
    currentPathRef.current = path
    if (isActiveGroup) editor.focus()
  }, [
    activeTab,
    showEditor,
    ready,
    serverId,
    setCachedContent,
    activeContent,
    isActiveGroup,
  ])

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
          // Models are shared across split panes and owned by the registry, so
          // never let an unmounting pane dispose the model another pane uses.
          keepCurrentModel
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
          <VscQuestion className="h-10 w-10" />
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
      <VscQuestion className="h-10 w-10" />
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
        <VscDesktopDownload className="h-4 w-4" />
        Download
      </button>
    </div>
  )
}
