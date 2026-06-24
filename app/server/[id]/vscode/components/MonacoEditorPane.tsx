'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Editor, { type OnMount, type Monaco } from '@monaco-editor/react'
import type { editor as MonacoEditor } from 'monaco-editor'
import { toast } from 'sonner'
import { Download, FileQuestion } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore } from '@/stores/vscodeStore'
import { getFileContents, saveFileContents, getFileDownload } from '@/api/server/files'
import { monacoLanguageFor } from '../lib/language'
import { Spinner } from '@/components/ui/spinner'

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

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<Monaco | null>(null)
  const modelsRef = useRef<Map<string, MonacoEditor.ITextModel>>(new Map())
  const baselineRef = useRef<Map<string, string>>(new Map())
  const viewStateRef = useRef<Map<string, MonacoEditor.ICodeEditorViewState | null>>(
    new Map()
  )
  const disposablesRef = useRef<Map<string, { dispose: () => void }>>(new Map())
  const currentPathRef = useRef<string | null>(null)
  const [ready, setReady] = useState(false)

  const activeTab = tabs.find((t) => t.path === activePath) || null
  const showEditor = !!activeTab && activeTab.editable && !activeTab.isImage

  const saveActive = useCallback(async () => {
    const path = currentPathRef.current
    if (!path) return
    const model = modelsRef.current.get(path)
    if (!model) return
    const value = model.getValue()
    try {
      await saveFileContents(serverId, path, value)
      baselineRef.current.set(path, value)
      setCachedContent(path, value)
      setDirty(path, false)
      toast.success('Saved')
    } catch {
      toast.error('Failed to save file')
    }
  }, [serverId, setCachedContent, setDirty])

  const saveRef = useRef(saveActive)
  saveRef.current = saveActive

  const onMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco
    editor.addAction({
      id: 'ptero-save',
      label: 'Save File',
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS],
      run: () => {
        void saveRef.current()
      },
    })
    setReady(true)
  }

  // Ensure a model exists for the active editable tab and switch to it.
  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco || !ready) return
    if (!activeTab || !showEditor) {
      // Detach so a stale model isn't shown beneath an overlay.
      if (currentPathRef.current) {
        viewStateRef.current.set(currentPathRef.current, editor.saveViewState())
      }
      return
    }

    const path = activeTab.path
    const content = useVscodeStore.getState().contentCache[path]

    if (content === undefined) {
      getFileContents(serverId, path, false)
        .then((c) => setCachedContent(path, c))
        .catch(() => toast.error('Failed to open file'))
      return
    }

    let model = modelsRef.current.get(path)
    if (!model) {
      const uri = monaco.Uri.parse('inmemory://server' + path)
      model =
        monaco.editor.getModel(uri) ||
        monaco.editor.createModel(content, monacoLanguageFor(activeTab.name), uri)
      modelsRef.current.set(path, model)
      baselineRef.current.set(path, content)
      const d = model.onDidChangeContent(() => {
        const m = modelsRef.current.get(path)
        if (!m) return
        useVscodeStore
          .getState()
          .setDirty(path, m.getValue() !== baselineRef.current.get(path))
      })
      disposablesRef.current.set(path, d)
    }

    if (editor.getModel() !== model) {
      if (currentPathRef.current && currentPathRef.current !== path) {
        viewStateRef.current.set(
          currentPathRef.current,
          editor.saveViewState()
        )
      }
      editor.setModel(model)
      const vs = viewStateRef.current.get(path)
      if (vs) editor.restoreViewState(vs)
    }
    currentPathRef.current = path
    editor.focus()
  }, [activeTab, showEditor, ready, serverId, setCachedContent])

  // Dispose models for tabs that were closed.
  useEffect(() => {
    const openPaths = new Set(tabs.map((t) => t.path))
    for (const path of Array.from(modelsRef.current.keys())) {
      if (!openPaths.has(path)) {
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

  // Dispose everything on unmount.
  useEffect(() => {
    return () => {
      disposablesRef.current.forEach((d) => d.dispose())
      modelsRef.current.forEach((m) => m.dispose())
      disposablesRef.current.clear()
      modelsRef.current.clear()
    }
  }, [])

  const loadingContent =
    showEditor &&
    activeTab &&
    useVscodeStore.getState().contentCache[activeTab.path] === undefined

  return (
    <div className="relative h-full w-full bg-[#1e1e1e]">
      <Editor
        theme="vs-dark"
        onMount={onMount}
        options={{
          fontSize: 13,
          lineHeight: 18,
          minimap: { enabled: true },
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          automaticLayout: true,
          renderWhitespace: 'selection',
          tabSize: 2,
          fixedOverflowWidgets: true,
          padding: { top: 4 },
        }}
      />

      {!activeTab && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1e1e1e] text-zinc-600">
          <FileQuestion className="h-10 w-10" />
          <p className="text-sm">Select a file from the explorer to start editing.</p>
        </div>
      )}

      {activeTab && activeTab.isImage && (
        <ImagePreview serverId={serverId} path={activeTab.path} />
      )}

      {activeTab && !activeTab.editable && !activeTab.isImage && (
        <BinaryPreview serverId={serverId} path={activeTab.path} name={activeTab.name} />
      )}

      {loadingContent && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1e1e1e]">
          <Spinner size="lg" className="text-zinc-400" />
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
    <div className="absolute inset-0 flex items-center justify-center overflow-auto bg-[#1e1e1e] p-4">
      {error ? (
        <p className="text-sm text-zinc-500">Failed to load image.</p>
      ) : url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={path}
          className="max-h-full max-w-full object-contain"
          style={{
            imageRendering: 'pixelated',
            background:
              'repeating-conic-gradient(#2a2a2a 0% 25%, #1e1e1e 0% 50%) 50% / 20px 20px',
          }}
        />
      ) : (
        <Spinner size="lg" className="text-zinc-400" />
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
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1e1e1e] text-zinc-500">
      <FileQuestion className="h-10 w-10" />
      <p className="text-sm">
        <span className="text-zinc-300">{name}</span> can&apos;t be opened in the
        editor.
      </p>
      <button
        onClick={async () => {
          try {
            const url = await getFileDownload(serverId, path)
            window.open(url, '_blank')
          } catch {
            toast.error('Failed to get download link')
          }
        }}
        className="flex items-center gap-2 rounded-sm bg-[#0e639c] px-3 py-1.5 text-sm text-white hover:bg-[#1177bb]"
      >
        <Download className="h-4 w-4" />
        Download
      </button>
    </div>
  )
}
