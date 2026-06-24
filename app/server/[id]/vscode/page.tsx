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
} from 'lucide-react'
import { useServerStore } from '@/stores/serverStore'
import { useShallow } from 'zustand/react/shallow'
import { useVscodeStore } from '@/stores/vscodeStore'
import { FileObject } from '@/api/server/files'
import { isImageName, monacoLanguageFor } from './lib/language'
import FileTree from './components/FileTree'
import EditorTabs from './components/EditorTabs'
import MonacoEditorPane from './components/MonacoEditorPane'
import TerminalPanel from './components/TerminalPanel'
import { Spinner } from '@/components/ui/spinner'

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
    activePath,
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
      activePath: s.activePath,
      setExpanded: s.setExpanded,
    }))
  )

  const rootRef = useRef<HTMLDivElement>(null)
  const workbenchRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>(0)
  const [dragging, setDragging] = useState<null | 'sidebar' | 'terminal'>(null)

  useEffect(() => {
    if (serverId) setServerId(serverId)
  }, [serverId, setServerId])

  // Fill the viewport from our top offset down to the bottom edge.
  useLayoutEffect(() => {
    const recalc = () => {
      if (!rootRef.current) return
      const top = rootRef.current.getBoundingClientRect().top
      setHeight(Math.max(320, window.innerHeight - top))
    }
    recalc()
    window.addEventListener('resize', recalc)
    return () => window.removeEventListener('resize', recalc)
  }, [])

  // Resizer drag handling.
  useEffect(() => {
    if (!dragging) return
    const onMove = (e: MouseEvent) => {
      const wb = workbenchRef.current
      if (!wb) return
      const rect = wb.getBoundingClientRect()
      if (dragging === 'sidebar') {
        setSidebarWidth(e.clientX - rect.left)
      } else {
        setTerminalHeight(rect.bottom - e.clientY)
      }
    }
    const onUp = () => setDragging(null)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
  }, [dragging, setSidebarWidth, setTerminalHeight])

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

  const refreshRoot = useCallback(() => {
    void useVscodeStore.getState().loadDir('/', true)
  }, [])

  if (!serverId) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className="flex w-full flex-col overflow-hidden bg-[#1e1e1e] text-zinc-300"
      style={{ height: height || undefined }}
    >
      <div className="flex min-h-0 flex-1">
        {/* Activity bar */}
        <div className="flex w-[48px] shrink-0 flex-col items-center gap-1 bg-[#333333] py-2">
          <div className="flex h-10 w-full items-center justify-center border-l-2 border-white text-white">
            <Files className="h-6 w-6" />
          </div>
          <button
            onClick={() => setTerminalOpen(!terminalOpen)}
            title="Toggle Terminal"
            className={`flex h-10 w-full items-center justify-center border-l-2 ${
              terminalOpen
                ? 'border-white text-white'
                : 'border-transparent text-zinc-500 hover:text-white'
            }`}
          >
            <TerminalSquare className="h-6 w-6" />
          </button>
        </div>

        {/* Sidebar (Explorer) */}
        <div
          className="flex shrink-0 flex-col bg-[#252526]"
          style={{ width: sidebarWidth }}
        >
          <div className="flex h-[35px] shrink-0 items-center justify-between pl-4 pr-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
            <span className="truncate" title={server?.name}>
              Explorer{server?.name ? ` — ${server.name}` : ''}
            </span>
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
              <IconBtn title="Refresh Explorer" onClick={refreshRoot}>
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

        {/* Sidebar resize handle */}
        <Resizer
          orientation="vertical"
          active={dragging === 'sidebar'}
          onStart={() => setDragging('sidebar')}
        />

        {/* Editor area */}
        <div ref={workbenchRef} className="flex min-w-0 flex-1 flex-col">
          <EditorTabs />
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
                <TerminalPanel
                  serverId={serverId}
                  onClose={() => setTerminalOpen(false)}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="flex h-[22px] shrink-0 items-center justify-between bg-[#007acc] px-3 text-[12px] text-white">
        <div className="flex items-center gap-3">
          <span className="truncate">{activePath ?? 'No file open'}</span>
        </div>
        <div className="flex items-center gap-3">
          {activePath && (
            <span className="uppercase">
              {monacoLanguageFor(activePath.split('/').pop() || '')}
            </span>
          )}
        </div>
      </div>

      {dragging && <div className="fixed inset-0 z-50 cursor-col-resize" />}
    </div>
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
      className="flex h-6 w-6 items-center justify-center rounded-sm text-zinc-400 hover:bg-white/10 hover:text-white"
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
      onMouseDown={(e) => {
        e.preventDefault()
        onStart()
      }}
      className={`group relative shrink-0 ${
        isV ? 'w-px cursor-col-resize' : 'h-px cursor-row-resize'
      } bg-[#1e1e1e]`}
    >
      {/* Wider invisible hit area + hover highlight */}
      <div
        className={`absolute ${
          isV
            ? '-left-1 -right-1 top-0 bottom-0'
            : '-top-1 -bottom-1 left-0 right-0'
        } ${active ? 'bg-[#007acc]' : 'hover:bg-[#007acc]/60'}`}
      />
    </div>
  )
}
