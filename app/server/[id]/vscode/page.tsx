'use client'

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  Files,
  FilePlus2,
  FolderPlus,
  RefreshCw,
  TerminalSquare,
  ChevronsDownUp,
  Save,
  WrapText,
  Settings as SettingsIcon,
  Maximize2,
  Minimize2,
  PanelLeft,
} from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore, SETTINGS_PATH } from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { FileObject } from '@/api/server/files'
import { isImageName, monacoLanguageFor } from './lib/language'
import { uiCssVars, getTheme, VSCODE_UI_FONT, shadcnOverrideVars } from './lib/themes'
import UploadOverlay from '@/components/UploadOverlay'
import FileTree from './components/FileTree'
import EditorTabs from './components/EditorTabs'
import Breadcrumb from './components/Breadcrumb'
import MonacoEditorPane from './components/MonacoEditorPane'
import BottomPanel from './components/BottomPanel'
import { Spinner } from '@/components/ui/spinner'
import './vscode.css'

export default function VscodePage() {
  const server = useServerStore((s) => s.server)
  const serverId = server?.uuid as string | undefined

  const {
    sidebarWidth,
    terminalHeight,
    terminalOpen,
    setSidebarWidth,
    setTerminalHeight,
    setTerminalOpen,
    setServerId,
    openTab,
    openSettings,
    activeTab,
    setExpanded,
  } = useVscodeStore(
    useShallow((s) => ({
      sidebarWidth: s.sidebarWidth,
      terminalHeight: s.terminalHeight,
      terminalOpen: s.terminalOpen,
      setSidebarWidth: s.setSidebarWidth,
      setTerminalHeight: s.setTerminalHeight,
      setTerminalOpen: s.setTerminalOpen,
      setServerId: s.setServerId,
      openTab: s.openTab,
      openSettings: s.openSettings,
      activeTab: s.tabs.find((t) => t.path === s.activePath) || null,
      setExpanded: s.setExpanded,
    }))
  )

  const theme = useVscodeSettings((s) => s.theme)
  const wordWrap = useVscodeSettings((s) => s.wordWrap)
  const activityBar = useVscodeSettings((s) => s.activityBar)
  const explorerOpen = useVscodeSettings((s) => s.explorerOpen)
  const setSetting = useVscodeSettings((s) => s.set)

  const rootRef = useRef<HTMLDivElement>(null)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const workbenchRef = useRef<HTMLDivElement>(null)
  const lastRefreshRef = useRef(0)
  const [height, setHeight] = useState<number>(0)
  const [dragging, setDragging] = useState<null | 'sidebar' | 'terminal'>(null)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    if (serverId) setServerId(serverId)
  }, [serverId, setServerId])

  useLayoutEffect(() => {
    const recalc = () => {
      if (fullscreen) {
        setHeight(window.innerHeight)
        return
      }
      if (!rootRef.current) return
      const top = rootRef.current.getBoundingClientRect().top
      setHeight(Math.max(320, window.innerHeight - top))
    }
    recalc()
    window.addEventListener('resize', recalc)
    return () => window.removeEventListener('resize', recalc)
  }, [fullscreen])

  // Resizer drag handling (pointer events so it works on touch/iPad too).
  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      if (dragging === 'sidebar') {
        const rect = sidebarRef.current?.getBoundingClientRect()
        if (rect) setSidebarWidth(e.clientX - rect.left)
      } else {
        const rect = workbenchRef.current?.getBoundingClientRect()
        if (rect) setTerminalHeight(rect.bottom - e.clientY)
      }
    }
    const onUp = () => {
      setDragging(null)
      document.body.style.userSelect = ''
    }
    document.body.style.userSelect = 'none'
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }
  }, [dragging, setSidebarWidth, setTerminalHeight])

  // Exit fullscreen with Escape.
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  // Refresh the tree on interaction (focus/visibility/click) — throttled so we
  // never hammer the API, but new files (e.g. a generated `world/`) show up.
  const refreshVisible = useCallback(() => {
    const now = Date.now()
    if (now - lastRefreshRef.current < 1500) return
    lastRefreshRef.current = now
    const { expanded, dirCache, loadDir } = useVscodeStore.getState()
    void loadDir('/', true)
    for (const [path, open] of Object.entries(expanded)) {
      if (open && path !== '/' && dirCache[path] !== undefined) {
        void loadDir(path, true)
      }
    }
  }, [])

  useEffect(() => {
    const onFocus = () => refreshVisible()
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshVisible()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [refreshVisible])

  const openFile = useCallback(
    (file: FileObject, path: string) => {
      openTab({
        path,
        name: file.name,
        mimetype: file.mimetype,
        editable: file.isEditable(),
        isImage: isImageName(file.name, file.mimetype),
      })
    },
    [openTab]
  )

  const collapseAll = useCallback(() => {
    const expanded = useVscodeStore.getState().expanded
    for (const key of Object.keys(expanded)) {
      if (key !== '/') setExpanded(key, false)
    }
  }, [setExpanded])

  if (!serverId) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  const langLabel = !activeTab
    ? ''
    : activeTab.path === SETTINGS_PATH
    ? ''
    : activeTab.isImage
    ? 'Image'
    : !activeTab.editable
    ? 'Binary'
    : monacoLanguageFor(activeTab.name)

  return (
    <div
      ref={rootRef}
      className={`flex w-full flex-col overflow-hidden bg-[var(--vsc-bg)] text-[var(--vsc-fg)] ${
        fullscreen ? 'fixed inset-0 z-[60]' : ''
      }`}
      style={{
        height: height || undefined,
        fontFamily: VSCODE_UI_FONT,
        ...uiCssVars(theme),
      }}
      onPointerDown={refreshVisible}
      onMouseMove={refreshVisible}
    >
      {/* Top toolbar / title bar */}
      <div className="flex h-[30px] shrink-0 items-center justify-between border-b border-[var(--vsc-border)] bg-[var(--vsc-tabbar)] px-2">
        <div className="flex items-center gap-2 text-[12px] text-[var(--vsc-fg-muted)]">
          <Files className="h-4 w-4" />
          <span className="truncate">{server?.name || 'Editor'}</span>
        </div>
        <div className="flex items-center gap-0.5">
          <ToolbarBtn
            title={activityBar ? 'Hide Activity Bar' : 'Show Activity Bar'}
            active={activityBar}
            onClick={() => setSetting('activityBar', !activityBar)}
          >
            <PanelLeft className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Save (Ctrl+S)"
            onClick={() => document.dispatchEvent(new CustomEvent('vscode:save'))}
          >
            <Save className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Toggle Word Wrap"
            active={wordWrap === 'on'}
            onClick={() => setSetting('wordWrap', wordWrap === 'on' ? 'off' : 'on')}
          >
            <WrapText className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title="Toggle Terminal"
            active={terminalOpen}
            onClick={() => setTerminalOpen(!terminalOpen)}
          >
            <TerminalSquare className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn title="Settings" onClick={openSettings}>
            <SettingsIcon className="h-4 w-4" />
          </ToolbarBtn>
          <ToolbarBtn
            title={fullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </ToolbarBtn>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Activity bar */}
        {activityBar && (
        <div className="flex w-[48px] shrink-0 flex-col items-center border-r border-[var(--vsc-border)] bg-[var(--vsc-activitybar)] py-1">
          <button
            onClick={() => setSetting('explorerOpen', !explorerOpen)}
            title="Explorer"
            className={`flex h-10 w-full cursor-pointer items-center justify-center border-l-2 ${
              explorerOpen
                ? 'border-[var(--vsc-fg)] text-[var(--vsc-fg)]'
                : 'border-transparent text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'
            }`}
          >
            <Files className="h-6 w-6" />
          </button>
          <button
            onClick={() => setTerminalOpen(!terminalOpen)}
            title="Toggle Terminal"
            className={`flex h-10 w-full cursor-pointer items-center justify-center border-l-2 ${
              terminalOpen
                ? 'border-[var(--vsc-fg)] text-[var(--vsc-fg)]'
                : 'border-transparent text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'
            }`}
          >
            <TerminalSquare className="h-6 w-6" />
          </button>
          <div className="flex-1" />
          <button
            onClick={openSettings}
            title="Settings"
            className="flex h-10 w-full cursor-pointer items-center justify-center border-l-2 border-transparent text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]"
          >
            <SettingsIcon className="h-6 w-6" />
          </button>
        </div>
        )}

        {/* Sidebar (Explorer) */}
        {explorerOpen && (
        <div
          ref={sidebarRef}
          className="flex shrink-0 flex-col bg-[var(--vsc-sidebar)]"
          style={{ width: sidebarWidth }}
        >
          <div className="flex h-[35px] shrink-0 items-center justify-between pl-4 pr-2 text-[11px] font-medium uppercase tracking-wide text-[var(--vsc-fg-muted)]">
            <span className="truncate">Explorer</span>
            <div className="flex items-center gap-0.5">
              <IconBtn
                title="New File"
                onClick={() => {
                  setExpanded('/', true)
                  document.dispatchEvent(
                    new CustomEvent('vscode:new', { detail: { type: 'file' } })
                  )
                }}
              >
                <FilePlus2 className="h-4 w-4" />
              </IconBtn>
              <IconBtn
                title="New Folder"
                onClick={() => {
                  setExpanded('/', true)
                  document.dispatchEvent(
                    new CustomEvent('vscode:new', {
                      detail: { type: 'folder' },
                    })
                  )
                }}
              >
                <FolderPlus className="h-4 w-4" />
              </IconBtn>
              <IconBtn
                title="Refresh Explorer"
                onClick={() => {
                  lastRefreshRef.current = 0
                  refreshVisible()
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </IconBtn>
              <IconBtn title="Collapse Folders" onClick={collapseAll}>
                <ChevronsDownUp className="h-4 w-4" />
              </IconBtn>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <FileTree serverId={serverId} onOpenFile={openFile} />
          </div>
        </div>
        )}

        {/* Sidebar resize handle */}
        {explorerOpen && (
          <Resizer
            orientation="vertical"
            active={dragging === 'sidebar'}
            onStart={() => setDragging('sidebar')}
          />
        )}

        {/* Editor area */}
        <div ref={workbenchRef} className="flex min-w-0 flex-1 flex-col">
          <EditorTabs />
          <Breadcrumb />
          <div className="min-h-0 flex-1">
            <MonacoEditorPane serverId={serverId} />
          </div>

          {terminalOpen && (
            <>
              <Resizer
                orientation="horizontal"
                active={dragging === 'terminal'}
                onStart={() => setDragging('terminal')}
              />
              <div style={{ height: terminalHeight }} className="shrink-0">
                <BottomPanel
                  serverId={serverId}
                  onClose={() => setTerminalOpen(false)}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex h-[22px] shrink-0 items-center justify-between border-t border-[var(--vsc-border)] bg-[var(--vsc-status-bg)] px-3 text-[12px] text-[var(--vsc-status-fg)]">
        <div className="flex items-center gap-3">
          <span className="truncate">
            {activeTab
              ? activeTab.path === SETTINGS_PATH
                ? 'Settings'
                : activeTab.path
              : 'No file open'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span>{getTheme(theme).label}</span>
          {langLabel && <span className="uppercase">{langLabel}</span>}
        </div>
      </div>

      {dragging && (
        <div
          className={`fixed inset-0 z-[70] ${
            dragging === 'sidebar' ? 'cursor-ew-resize' : 'cursor-ns-resize'
          }`}
        />
      )}

      {/* VSCode-themed copy of the upload overlay (the global one hides on this route). */}
      <div style={shadcnOverrideVars(theme)}>
        <UploadOverlay forceShow />
      </div>
    </div>
  )
}

function ToolbarBtn({
  title,
  active,
  onClick,
  children,
}: {
  title: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm hover:bg-white/10 ${
        active ? 'text-[var(--vsc-fg)]' : 'text-[var(--vsc-fg-muted)]'
      }`}
      style={active ? { background: 'color-mix(in srgb, var(--vsc-accent) 30%, transparent)' } : undefined}
    >
      {children}
    </button>
  )
}

function IconBtn({
  title,
  onClick,
  children,
}: {
  title: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-sm text-[var(--vsc-fg-muted)] hover:bg-white/10 hover:text-[var(--vsc-fg)]"
    >
      {children}
    </button>
  )
}

function Resizer({
  orientation,
  active,
  onStart,
}: {
  orientation: 'vertical' | 'horizontal'
  active: boolean
  onStart: () => void
}) {
  const isV = orientation === 'vertical'
  return (
    <div
      onPointerDown={(e) => {
        e.preventDefault()
        onStart()
      }}
      className={`relative z-10 shrink-0 touch-none ${
        isV
          ? 'w-px cursor-ew-resize hover:bg-[var(--vsc-accent)]'
          : 'h-px cursor-ns-resize hover:bg-[var(--vsc-accent)]'
      }`}
      style={{ backgroundColor: active ? 'var(--vsc-accent)' : 'var(--vsc-border)' }}
    >
      {/* Wider invisible hit area for easier grabbing (visible line stays 1px). */}
      <div
        className={`absolute ${
          isV ? '-left-1 -right-1 inset-y-0' : '-top-1 -bottom-1 inset-x-0'
        }`}
      />
    </div>
  )
}
