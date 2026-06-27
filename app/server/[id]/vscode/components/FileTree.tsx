'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useShallow } from 'zustand/react/shallow'
import { VscChevronRight, VscFolder, VscFolderOpened } from 'react-icons/vsc'
import { toast } from 'sonner'
import {
  useVscodeStore,
  SETTINGS_PATH,
  joinPath,
  dirnamePath,
  basenamePath,
  toRootRelative,
} from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import {
  renameFiles,
  createDirectory,
  deleteFiles,
  decompressFiles,
  saveFileContents,
  getFileDownload,
  FileObject,
} from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { fileIconFor, isImageName } from '../lib/language'
import { vscError, vscInfo } from '../lib/toast'
import {
  extractFilesFromDataTransfer,
  uploadFilesToDir,
  LARGE_UPLOAD_THRESHOLD,
  FileWithPath,
} from '../lib/upload'
import {
  detectEditorDropTarget,
  EditorDropOverlay,
  type EditorDropTarget,
} from '../lib/editorDnd'
import {
  ContextMenu,
  ContextMenuTrigger,
  VscMenuContent,
  VscMenuItem,
  VscMenuSeparator,
} from './vsc-menu'

const sortEntries = (files: FileObject[]): FileObject[] =>
  [...files].sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1
    return a.name.localeCompare(b.name)
  })

// Archive types Pterodactyl can decompress — by mimetype (like its file
// manager) plus an extension fallback for when the mimetype isn't recognised.
const ARCHIVE_NAME_RE =
  /\.(zip|rar|7z|tar|tgz|tbz2|tbz|txz|tzst|gz|bz2|xz|zst|br|lz4|sz)$/i
const isArchiveFile = (file: FileObject) =>
  (typeof file.isArchiveType === 'function' && file.isArchiveType()) ||
  ARCHIVE_NAME_RE.test(file.name)

interface CreatingState {
  dir: string
  type: 'file' | 'folder'
}

interface TreeCtx {
  serverId: string
  openFile: (file: FileObject, path: string) => void
  refreshDir: (dir: string) => void
  creating: CreatingState | null
  beginCreate: (dir: string, type: 'file' | 'folder') => void
  cancelCreate: () => void
  renaming: string | null
  beginRename: (path: string) => void
  cancelRename: () => void
  deleteEntry: (path: string, isFile: boolean) => void
  selection: Set<string>
  onRowClick: (
    path: string,
    isFile: boolean,
    e: React.MouseEvent,
    file?: FileObject
  ) => void
  dropDir: string | null
  startPointerDrag: (
    e: React.PointerEvent,
    sourcePath: string,
    file?: FileObject
  ) => void
  consumeDrag: () => boolean
  onFilesDragOver: (e: React.DragEvent, dir: string) => void
  onFilesDrop: (e: React.DragEvent, dir: string) => void
}

const TreeContext = createContext<TreeCtx | null>(null)
const useTree = () => useContext(TreeContext)!

const ROW_BASE_PADDING = 8
const INDENT = 12

function NameInput({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: string
  onSubmit: (value: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)
  const settled = useRef(false)

  // Focus the field, retrying each frame until it sticks. When opened from a
  // context menu, Radix's closing focus-trap steals focus for a frame or two;
  // we keep trying until the menu has fully torn down, then select the name.
  // `settled` guards onBlur so those transient focus bounces don't cancel.
  useEffect(() => {
    let cancelled = false
    let frames = 0
    settled.current = false
    const focusInput = () => {
      if (cancelled) return
      const el = ref.current
      if (!el) return
      el.focus()
      if (document.activeElement === el) {
        settled.current = true
        const dot = initial.lastIndexOf('.')
        if (dot > 0) el.setSelectionRange(0, dot)
        else el.select()
      } else if (frames++ < 30) {
        requestAnimationFrame(focusInput)
      }
    }
    focusInput()
    return () => {
      cancelled = true
    }
  }, [initial])

  return (
    <input
      ref={ref}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          const v = value.trim()
          if (v) onSubmit(v)
          else onCancel()
        } else if (e.key === 'Escape') onCancel()
      }}
      onBlur={() => {
        // Ignore focus bounces while a closing context menu still has the trap.
        if (!settled.current) return
        const v = value.trim()
        if (v && v !== initial) onSubmit(v)
        else onCancel()
      }}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      className="h-[20px] flex-1 min-w-0 rounded-sm border border-[var(--vsc-accent)] bg-[var(--vsc-input-bg)] px-1 text-[13px] text-[var(--vsc-fg)] outline-none"
    />
  )
}

const dropHighlightStyle: React.CSSProperties = {
  boxShadow: 'inset 0 0 0 1px var(--vsc-accent)',
  backgroundColor: 'color-mix(in srgb, var(--vsc-accent) 12%, transparent)',
}

function FileNode({ file, path, depth }: { file: FileObject; path: string; depth: number }) {
  const ctx = useTree()
  const isActive = useVscodeStore((s) => {
    const g = s.groups.find((x) => x.id === s.activeGroupId)
    return g?.activePath === path
  })
  const isOpen = useVscodeStore((s) =>
    s.groups.some((g) => g.tabs.some((t) => t.path === path))
  )
  const prefetchContent = useVscodeStore((s) => s.prefetchContent)
  const renaming = ctx.renaming === path

  const { Icon, className } = fileIconFor(file.name)
  const editable = file.isEditable()
  const image = isImageName(file.name, file.mimetype)
  const canPrefetch = editable && !image
  const parentDir = dirnamePath(path)

  if (renaming) {
    return (
      <div
        className="flex h-[22px] items-center gap-1 pr-2"
        style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
      >
        <Icon className={`h-4 w-4 shrink-0 ${className}`} />
        <NameInput
          initial={file.name}
          onCancel={ctx.cancelRename}
          onSubmit={(value) => {
            ctx.cancelRename()
            renameFiles(ctx.serverId, parentDir, [{ from: file.name, to: value }])
              .then(() => {
                useVscodeStore
                  .getState()
                  .applyPathRename(path, joinPath(parentDir, value))
                ctx.refreshDir(parentDir)
              })
              .catch((e) => vscError(httpErr(e)))
          }}
        />
      </div>
    )
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          data-drop-dir={parentDir}
          data-tree-path={path}
          onPointerDown={(e) => ctx.startPointerDrag(e, path, file)}
          onDragOver={(e) => ctx.onFilesDragOver(e, parentDir)}
          onDrop={(e) => ctx.onFilesDrop(e, parentDir)}
          onClick={(e) => {
            if (ctx.consumeDrag()) return
            ctx.onRowClick(path, true, e, file)
          }}
          onMouseEnter={() => canPrefetch && prefetchContent(path)}
          title={file.name}
          className={`group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-[18px] text-[var(--vsc-fg)] select-none ${
            ctx.selection.has(path)
              ? 'bg-[var(--vsc-active)]'
              : 'hover:bg-[var(--vsc-hover)]'
          }`}
          style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
        >
          <Icon className={`h-4 w-4 shrink-0 ${className}`} />
          <span className={`truncate ${isOpen && !isActive ? 'italic' : ''}`}>
            {file.name}
          </span>
        </div>
      </ContextMenuTrigger>
      <VscMenuContent className="w-52">
        <VscMenuItem onClick={() => ctx.openFile(file, path)}>Open</VscMenuItem>
        <VscMenuItem onClick={() => ctx.beginRename(path)}>Rename</VscMenuItem>
        <VscMenuItem
          onClick={async () => {
            try {
              const url = await getFileDownload(ctx.serverId, path)
              window.open(url, '_blank')
            } catch (e) {
              vscError(httpErr(e))
            }
          }}
        >
          Download
        </VscMenuItem>
        {isArchiveFile(file) && (
          <VscMenuItem
            onClick={async () => {
              const id = vscInfo(`Unarchiving ${file.name}…`, {
                duration: Infinity,
              })
              try {
                await decompressFiles(ctx.serverId, parentDir, file.name)
                toast.dismiss(id)
                ctx.refreshDir(parentDir)
              } catch (e) {
                toast.dismiss(id)
                vscError(httpErr(e))
              }
            }}
          >
            Unarchive
          </VscMenuItem>
        )}
        <VscMenuItem onClick={() => navigator.clipboard.writeText(path)}>
          Copy Path
        </VscMenuItem>
        <VscMenuSeparator />
        <VscMenuItem variant="destructive" onClick={() => ctx.deleteEntry(path, true)}>
          Delete
        </VscMenuItem>
      </VscMenuContent>
    </ContextMenu>
  )
}

function DirNode({ path, depth }: { path: string; depth: number }) {
  const ctx = useTree()
  const name = basenamePath(path)
  const isSelected = ctx.selection.has(path)

  const expanded = useVscodeStore((s) => !!s.expanded[path])
  const loading = useVscodeStore((s) => !!s.loadingDirs[path])
  const children = useVscodeStore((s) => s.dirCache[path])
  const dropActive = ctx.dropDir === path
  const prefetchDir = useVscodeStore((s) => s.prefetchDir)
  const loadDir = useVscodeStore((s) => s.loadDir)

  const renaming = ctx.renaming === path

  useEffect(() => {
    if (expanded && children === undefined && !loading) void loadDir(path)
  }, [expanded, children, loading, loadDir, path])

  return (
    <div>
      {renaming ? (
        <div
          className="flex h-[22px] items-center gap-1 pr-2"
          style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
        >
          <VscChevronRight className="h-4 w-4 shrink-0 opacity-60" />
          <VscFolder className="h-4 w-4 shrink-0 text-sky-300/80" />
          <NameInput
            initial={name}
            onCancel={ctx.cancelRename}
            onSubmit={(value) => {
              ctx.cancelRename()
              const parent = dirnamePath(path)
              renameFiles(ctx.serverId, parent, [{ from: name, to: value }])
                .then(() => {
                  useVscodeStore
                    .getState()
                    .applyPathRename(path, joinPath(parent, value))
                  ctx.refreshDir(parent)
                })
                .catch((e) => vscError(httpErr(e)))
            }}
          />
        </div>
      ) : (
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              data-drop-dir={path}
              data-tree-path={path}
              onPointerDown={(e) => ctx.startPointerDrag(e, path)}
              onDragOver={(e) => ctx.onFilesDragOver(e, path)}
              onDrop={(e) => ctx.onFilesDrop(e, path)}
              onClick={(e) => {
                if (ctx.consumeDrag()) return
                ctx.onRowClick(path, false, e)
              }}
              onMouseEnter={() => prefetchDir(path)}
              title={name}
              className={`group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-[18px] text-[var(--vsc-fg)] select-none ${
                isSelected ? 'bg-[var(--vsc-active)]' : 'hover:bg-[var(--vsc-hover)]'
              }`}
              style={{
                paddingLeft: ROW_BASE_PADDING + depth * INDENT,
                ...(dropActive ? dropHighlightStyle : {}),
              }}
            >
              <VscChevronRight
                className={`h-4 w-4 shrink-0 opacity-60 transition-transform ${
                  expanded ? 'rotate-90' : ''
                }`}
              />
              {expanded ? (
                <VscFolderOpened className="h-4 w-4 shrink-0 text-sky-300/80" />
              ) : (
                <VscFolder className="h-4 w-4 shrink-0 text-sky-300/80" />
              )}
              <span className="truncate">{name}</span>
            </div>
          </ContextMenuTrigger>
          <VscMenuContent className="w-52">
            <VscMenuItem onClick={() => ctx.beginCreate(path, 'file')}>
              New File
            </VscMenuItem>
            <VscMenuItem onClick={() => ctx.beginCreate(path, 'folder')}>
              New Folder
            </VscMenuItem>
            <VscMenuSeparator />
            <VscMenuItem onClick={() => ctx.beginRename(path)}>Rename</VscMenuItem>
            <VscMenuItem onClick={() => ctx.refreshDir(path)}>Refresh</VscMenuItem>
            <VscMenuItem onClick={() => navigator.clipboard.writeText(path)}>
              Copy Path
            </VscMenuItem>
            <VscMenuSeparator />
            <VscMenuItem
              variant="destructive"
              onClick={() => ctx.deleteEntry(path, false)}
            >
              Delete
            </VscMenuItem>
          </VscMenuContent>
        </ContextMenu>
      )}

      {expanded && (
        <div>
          {ctx.creating?.dir === path && (
            <CreateRow dir={path} type={ctx.creating.type} depth={depth + 1} />
          )}
          <DirChildren path={path} depth={depth + 1} loading={loading} entries={children} />
        </div>
      )}
    </div>
  )
}

function DirChildren({
  path,
  depth,
  loading,
  entries,
}: {
  path: string
  depth: number
  loading: boolean
  entries: FileObject[] | undefined
}) {
  const ctx = useTree()
  if (entries === undefined) {
    return loading ? (
      <div
        className="py-0.5 text-[12px] text-[var(--vsc-fg-muted)]"
        style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
      >
        Loading…
      </div>
    ) : null
  }

  if (entries.length === 0) {
    return (
      <div
        data-drop-dir={path}
        onDragOver={(e) => ctx.onFilesDragOver(e, path)}
        onDrop={(e) => ctx.onFilesDrop(e, path)}
        className="py-0.5 text-[12px] italic text-[var(--vsc-fg-muted)]"
        style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
      >
        (empty)
      </div>
    )
  }

  const sorted = sortEntries(entries.slice(0, 250))

  return (
    <>
      {entries.length > 250 && (
        <div
          className="py-0.5 text-[11px] text-amber-500/80"
          style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
        >
          250+ entries - use SFTP for the rest
        </div>
      )}
      {sorted.map((child) => {
        const childPath = joinPath(path, child.name)
        return child.isFile ? (
          <FileNode key={child.key} file={child} path={childPath} depth={depth} />
        ) : (
          <DirNode key={child.key} path={childPath} depth={depth} />
        )
      })}
    </>
  )
}

function CreateRow({
  dir,
  type,
  depth,
}: {
  dir: string
  type: 'file' | 'folder'
  depth: number
}) {
  const ctx = useTree()
  return (
    <div
      className="flex h-[22px] items-center gap-1 pr-2"
      style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
    >
      {type === 'folder' ? (
        <VscFolder className="h-4 w-4 shrink-0 text-sky-300/80" />
      ) : (
        <span className="w-4 shrink-0" />
      )}
      <NameInput
        initial=""
        onCancel={ctx.cancelCreate}
        onSubmit={(value) => {
          ctx.cancelCreate()
          if (type === 'folder') {
            createDirectory(ctx.serverId, dir, value)
              .then(() => ctx.refreshDir(dir))
              .catch((e) => vscError(httpErr(e)))
          } else {
            const newPath = joinPath(dir, value)
            saveFileContents(ctx.serverId, newPath, '')
              .then(() => {
                useVscodeStore.getState().setCachedContent(newPath, '')
                ctx.refreshDir(dir)
                ctx.openFile(
                  {
                    name: value,
                    isFile: true,
                    mimetype: 'text/plain',
                    isEditable: () => true,
                  } as unknown as FileObject,
                  newPath
                )
              })
              .catch((e) => vscError(httpErr(e)))
          }
        }}
      />
    </div>
  )
}

const httpErr = (e: unknown): string => httpErrorToHuman(e)

interface FileTreeProps {
  serverId: string
  onOpenFile: (file: FileObject, path: string) => void
}

const DRAG_THRESHOLD = 5
const TOUCH_HOLD_MS = 220

export default function FileTree({ serverId, onOpenFile }: FileTreeProps) {
  const { storeServerId, rootChildren, rootLoading, loadDir, setExpanded } =
    useVscodeStore(
      useShallow((s) => ({
        storeServerId: s.serverId,
        rootChildren: s.dirCache['/'],
        rootLoading: !!s.loadingDirs['/'],
        loadDir: s.loadDir,
        setExpanded: s.setExpanded,
      }))
    )

  const [creating, setCreating] = useState<CreatingState | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropDir, setDropDir] = useState<string | null>(null)
  const [dragLabel, setDragLabel] = useState<string | null>(null)
  const [selection, setSelection] = useState<Set<string>>(() => new Set())
  const [editorDrop, setEditorDrop] = useState<EditorDropTarget | null>(null)
  const [pendingUpload, setPendingUpload] = useState<{
    dir: string
    files: FileWithPath[]
  } | null>(null)
  const [pendingMove, setPendingMove] = useState<{
    sources: string[]
    destDir: string
  } | null>(null)
  const [moveDontAsk, setMoveDontAsk] = useState(false)

  const activePath = useVscodeStore((s) => {
    const g = s.groups.find((x) => x.id === s.activeGroupId)
    return g?.activePath ?? null
  })

  const scrollRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const dropDirRef = useRef<string | null>(null)
  const editorDropRef = useRef<EditorDropTarget | null>(null)
  const selectedRef = useRef<{ path: string; isFile: boolean } | null>(null)
  const selectionRef = useRef<Set<string>>(selection)
  selectionRef.current = selection
  const anchorRef = useRef<string | null>(null)
  const justDragged = useRef(false)
  const dragState = useRef<{
    source: string
    sources: string[]
    file?: FileObject
    startX: number
    startY: number
    started: boolean
    touch: boolean
  } | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const moveHandler = useRef<((e: PointerEvent) => void) | null>(null)
  const upHandler = useRef<((e: PointerEvent) => void) | null>(null)

  useEffect(() => {
    if (storeServerId === serverId) void loadDir('/')
  }, [storeServerId, serverId, loadDir])

  // Toolbar "New File/Folder" — target the selected dir (or the selected
  // file's parent), falling back to root when nothing is selected.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { type: 'file' | 'folder' }
      const sel = selectedRef.current
      const dir = sel ? (sel.isFile ? dirnamePath(sel.path) : sel.path) : '/'
      setExpanded(dir, true)
      setRenaming(null)
      setCreating({ dir, type: detail.type })
    }
    document.addEventListener('vscode:new', handler)
    return () => document.removeEventListener('vscode:new', handler)
  }, [setExpanded])

  const refreshDir = useCallback(
    (dir: string) => {
      void loadDir(dir, true)
    },
    [loadDir]
  )

  // Expand a path's folder chain and scroll the row into view.
  const revealPath = useCallback(
    async (path: string) => {
      const parts = path.split('/').filter(Boolean)
      let acc = ''
      for (let i = 0; i < parts.length - 1; i++) {
        acc += '/' + parts[i]
        setExpanded(acc, true)
        await loadDir(acc)
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const esc = path.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
          const el = scrollRef.current?.querySelector(
            `[data-tree-path="${esc}"]`
          ) as HTMLElement | null
          el?.scrollIntoView({ block: 'nearest' })
        })
      )
    },
    [setExpanded, loadDir]
  )

  // Follow the active editor file: highlight it in the tree and (after the
  // first load) expand its folders + scroll it into view, like VSCode.
  const firstReveal = useRef(true)
  useEffect(() => {
    if (!activePath || activePath === SETTINGS_PATH) return
    setSelection(new Set([activePath]))
    anchorRef.current = activePath
    if (firstReveal.current) {
      firstReveal.current = false
      return
    }
    void revealPath(activePath)
  }, [activePath, revealPath])

  const executeMove = useCallback(
    async (sourcePaths: string[], destDir: string) => {
      const moves: { src: string; target: string }[] = []
      const parents = new Set<string>([destDir])
      for (const src of sourcePaths) {
        const parent = dirnamePath(src)
        if (parent === destDir) continue
        if (destDir === src || destDir.startsWith(src + '/')) continue
        moves.push({ src, target: joinPath(destDir, basenamePath(src)) })
        parents.add(parent)
      }
      if (moves.length === 0) return
      try {
        await renameFiles(
          serverId,
          '/',
          moves.map((m) => ({
            from: toRootRelative(m.src),
            to: toRootRelative(m.target),
          }))
        )
        for (const m of moves)
          useVscodeStore.getState().applyPathRename(m.src, m.target)
        setExpanded(destDir, true)
        for (const p of parents) refreshDir(p)
        // Moved paths are stale; re-sync selection to the active file.
        const st = useVscodeStore.getState()
        const g = st.groups.find((x) => x.id === st.activeGroupId)
        setSelection(new Set(g?.activePath ? [g.activePath] : []))
      } catch (e) {
        vscError(httpErr(e))
      }
    },
    [serverId, refreshDir, setExpanded]
  )

  // Gate a move behind the confirmation modal (unless disabled in settings).
  const requestMove = useCallback(
    (sourcePaths: string[], destDir: string) => {
      const valid = sourcePaths.filter((src) => {
        if (dirnamePath(src) === destDir) return false
        if (destDir === src || destDir.startsWith(src + '/')) return false
        return true
      })
      if (valid.length === 0) return
      if (useVscodeSettings.getState().confirmMove) {
        setMoveDontAsk(false)
        setPendingMove({ sources: valid, destDir })
      } else {
        void executeMove(valid, destDir)
      }
    },
    [executeMove]
  )

  const deleteEntry = useCallback(
    (path: string, isFile: boolean) => {
      const name = basenamePath(path)
      if (
        !window.confirm(
          `Delete ${isFile ? 'file' : 'folder'} "${name}"? This cannot be undone.`
        )
      )
        return
      const parent = dirnamePath(path)
      deleteFiles(serverId, parent, [name])
        .then(() => {
          useVscodeStore.getState().removePathFromState(path)
          refreshDir(parent)
        })
        .catch((e) => vscError(httpErr(e)))
    },
    [serverId, refreshDir]
  )

  // ---- Pointer-based drag (works on mouse + touch/iPad) ----
  const endDrag = useCallback(
    (commit: boolean) => {
      if (holdTimer.current) {
        clearTimeout(holdTimer.current)
        holdTimer.current = null
      }
      if (moveHandler.current)
        window.removeEventListener('pointermove', moveHandler.current)
      if (upHandler.current) {
        window.removeEventListener('pointerup', upHandler.current)
        window.removeEventListener('pointercancel', upHandler.current)
      }
      moveHandler.current = null
      upHandler.current = null

      const state = dragState.current
      if (scrollRef.current) scrollRef.current.style.touchAction = ''
      document.body.style.userSelect = ''

      if (state?.started && commit) {
        justDragged.current = true
        setTimeout(() => (justDragged.current = false), 300)
        const editorTarget = editorDropRef.current
        if (editorTarget && state.file) {
          // Dropped a file onto the editor → open it there (or split a new group).
          const file = state.file
          const tab = {
            path: state.source,
            name: file.name,
            mimetype: file.mimetype,
            editable: file.isEditable(),
            isImage: isImageName(file.name, file.mimetype),
          }
          const store = useVscodeStore.getState()
          if (editorTarget.kind === 'split' && editorTarget.side)
            store.openTabInNewGroup(
              tab,
              editorTarget.groupId,
              editorTarget.direction ?? 'row',
              editorTarget.side
            )
          else store.openTab(tab, editorTarget.groupId)
        } else if (dropDirRef.current != null) {
          requestMove(state.sources, dropDirRef.current)
        }
      } else if (state?.started) {
        justDragged.current = true
        setTimeout(() => (justDragged.current = false), 300)
      }
      dragState.current = null
      setDragLabel(null)
      setDropDir(null)
      dropDirRef.current = null
      setEditorDrop(null)
      editorDropRef.current = null
    },
    [requestMove]
  )

  const beginActiveDrag = useCallback(() => {
    const st = dragState.current
    if (!st) return
    setDragLabel(
      st.sources.length > 1 ? `${st.sources.length} items` : basenamePath(st.source)
    )
    if (scrollRef.current) scrollRef.current.style.touchAction = 'none'
    document.body.style.userSelect = 'none'
  }, [])

  const positionGhost = (x: number, y: number) => {
    if (ghostRef.current)
      ghostRef.current.style.transform = `translate(${x + 12}px, ${y + 12}px)`
  }

  const updateDropFromPoint = (x: number, y: number) => {
    // A dragged file can land in the editor (open / split); dirs only move within the tree.
    if (dragState.current?.file) {
      const target = detectEditorDropTarget(x, y)
      if (target) {
        editorDropRef.current = target
        setEditorDrop(target)
        dropDirRef.current = null
        setDropDir(null)
        return
      }
    }
    editorDropRef.current = null
    setEditorDrop(null)
    const el = document.elementFromPoint(x, y) as HTMLElement | null
    const dropEl = el?.closest('[data-drop-dir]') as HTMLElement | null
    const dir = dropEl?.getAttribute('data-drop-dir') ?? null
    dropDirRef.current = dir
    setDropDir(dir)
  }

  const startPointerDrag = useCallback(
    (e: React.PointerEvent, sourcePath: string, file?: FileObject) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      // Drag the whole multi-selection if the grabbed row is part of it.
      const sel = selectionRef.current
      const sources =
        sel.has(sourcePath) && sel.size > 1 ? Array.from(sel) : [sourcePath]
      dragState.current = {
        source: sourcePath,
        sources,
        file,
        startX: e.clientX,
        startY: e.clientY,
        started: false,
        touch: e.pointerType === 'touch',
      }

      const onMove = (ev: PointerEvent) => {
        const st = dragState.current
        if (!st) return
        const dx = Math.abs(ev.clientX - st.startX)
        const dy = Math.abs(ev.clientY - st.startY)
        if (!st.started) {
          if (st.touch) {
            // Movement before the hold timer = the user is scrolling, not dragging.
            if (dx > 8 || dy > 8) endDrag(false)
            return
          }
          if (dx > DRAG_THRESHOLD || dy > DRAG_THRESHOLD) {
            st.started = true
            beginActiveDrag()
          } else return
        }
        positionGhost(ev.clientX, ev.clientY)
        updateDropFromPoint(ev.clientX, ev.clientY)
      }

      const onUp = () => endDrag(true)

      moveHandler.current = onMove
      upHandler.current = onUp
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
      window.addEventListener('pointercancel', onUp)

      if (e.pointerType === 'touch') {
        holdTimer.current = setTimeout(() => {
          const st = dragState.current
          if (st && !st.started) {
            st.started = true
            beginActiveDrag()
            positionGhost(st.startX, st.startY)
            updateDropFromPoint(st.startX, st.startY)
          }
        }, TOUCH_HOLD_MS)
      }
    },
    [beginActiveDrag, endDrag]
  )

  const consumeDrag = useCallback(() => {
    if (justDragged.current) {
      justDragged.current = false
      return true
    }
    return false
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dragState.current) endDrag(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [endDrag])

  // ---- OS file upload via native drag/drop ----
  const onFilesDragOver = useCallback((e: React.DragEvent, dir: string) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'copy'
    dropDirRef.current = dir
    setDropDir(dir)
  }, [])

  const onFilesDrop = useCallback(
    async (e: React.DragEvent, dir: string) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      e.stopPropagation()
      setDropDir(null)
      dropDirRef.current = null
      const files = await extractFilesFromDataTransfer(e.dataTransfer)
      if (files.length === 0) return
      if (files.length >= LARGE_UPLOAD_THRESHOLD) {
        setPendingUpload({ dir, files })
      } else {
        uploadFilesToDir(serverId, dir, files, () => refreshDir(dir))
      }
    },
    [serverId, refreshDir]
  )

  // Clicking the empty area targets the root dir for new files and clears any
  // directory selection so you can create at the root after selecting a folder.
  const selectRoot = useCallback(() => {
    selectedRef.current = { path: '/', isFile: false }
    anchorRef.current = null
    setSelection(new Set())
  }, [])

  const ctxValue: TreeCtx = {
    serverId,
    openFile: onOpenFile,
    refreshDir,
    creating,
    beginCreate: (dir, type) => {
      setExpanded(dir, true)
      setRenaming(null)
      setCreating({ dir, type })
    },
    cancelCreate: () => setCreating(null),
    renaming,
    beginRename: (path) => {
      setCreating(null)
      setRenaming(path)
    },
    cancelRename: () => setRenaming(null),
    deleteEntry,
    selection,
    onRowClick: (path, isFile, e, file) => {
      selectedRef.current = { path, isFile }
      // Shift+click → contiguous range from the anchor (in rendered order).
      if (e.shiftKey && anchorRef.current) {
        const rows = Array.from(
          scrollRef.current?.querySelectorAll('[data-tree-path]') ?? []
        )
          .map((el) => el.getAttribute('data-tree-path') ?? '')
          .filter(Boolean)
        const ai = rows.indexOf(anchorRef.current)
        const ti = rows.indexOf(path)
        if (ai !== -1 && ti !== -1) {
          const [lo, hi] = ai < ti ? [ai, ti] : [ti, ai]
          setSelection(new Set(rows.slice(lo, hi + 1)))
        } else {
          setSelection(new Set([path]))
        }
        return
      }
      // Ctrl/Cmd+click → toggle this row in the selection.
      if (e.ctrlKey || e.metaKey) {
        setSelection((prev) => {
          const next = new Set(prev)
          if (next.has(path)) next.delete(path)
          else next.add(path)
          return next
        })
        anchorRef.current = path
        return
      }
      // Plain click → single-select and open / toggle.
      anchorRef.current = path
      setSelection(new Set([path]))
      if (isFile && file) onOpenFile(file, path)
      else if (!isFile) useVscodeStore.getState().toggleExpanded(path)
    },
    dropDir,
    startPointerDrag,
    consumeDrag,
    onFilesDragOver,
    onFilesDrop,
  }

  const sorted = rootChildren ? sortEntries(rootChildren.slice(0, 250)) : []
  const rootDropActive = dropDir === '/'

  return (
    <TreeContext.Provider value={ctxValue}>
      <div
        ref={scrollRef}
        data-drop-dir="/"
        className="vsc-scroll flex h-full flex-col overflow-auto"
        style={
          rootDropActive
            ? {
                backgroundColor:
                  'color-mix(in srgb, var(--vsc-accent) 8%, transparent)',
              }
            : undefined
        }
        onDragOver={(e) => onFilesDragOver(e, '/')}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDropDir(null)
        }}
        onDrop={(e) => onFilesDrop(e, '/')}
      >
        <div className="shrink-0">
          {creating?.dir === '/' && (
            <CreateRow dir="/" type={creating.type} depth={0} />
          )}

          {rootChildren === undefined ? (
            rootLoading ? (
              <div className="px-3 py-2 text-[12px] text-[var(--vsc-fg-muted)]">
                Loading…
              </div>
            ) : null
          ) : sorted.length === 0 && !creating ? (
            <div className="px-3 py-2 text-[12px] italic text-[var(--vsc-fg-muted)]">
              This directory is empty.
            </div>
          ) : (
            sorted.map((child) => {
              const childPath = joinPath('/', child.name)
              return child.isFile ? (
                <FileNode key={child.key} file={child} path={childPath} depth={0} />
              ) : (
                <DirNode key={child.key} path={childPath} depth={0} />
              )
            })
          )}
        </div>

        {/* Empty area below the tree: targets the root directory. Clicking it
            deselects everything; right-clicking offers New File / New Folder. */}
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              data-drop-dir="/"
              className="min-h-[48px] flex-1"
              onClick={selectRoot}
            />
          </ContextMenuTrigger>
          <VscMenuContent className="w-52">
            <VscMenuItem onClick={() => ctxValue.beginCreate('/', 'file')}>
              New File
            </VscMenuItem>
            <VscMenuItem onClick={() => ctxValue.beginCreate('/', 'folder')}>
              New Folder
            </VscMenuItem>
            <VscMenuSeparator />
            <VscMenuItem onClick={() => refreshDir('/')}>Refresh</VscMenuItem>
          </VscMenuContent>
        </ContextMenu>
      </div>

      {/* Floating drag ghost */}
      {dragLabel && (
        <div
          ref={ghostRef}
          className="pointer-events-none fixed left-0 top-0 z-[100] rounded-sm border border-[var(--vsc-accent)] bg-[var(--vsc-sidebar)] px-2 py-0.5 text-[12px] text-[var(--vsc-fg)] shadow-lg"
        >
          {dragLabel}
        </div>
      )}

      {/* Editor split/open target highlight while dragging a file out of the tree. */}
      {editorDrop && <EditorDropOverlay target={editorDrop} />}

      {/* Large upload warning (VSCode-themed) */}
      {pendingUpload && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center bg-black/50 pt-[15vh]"
          onClick={() => setPendingUpload(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[460px] max-w-[90vw] rounded-[6px] border border-[var(--vsc-border)] bg-[var(--vsc-sidebar)] text-[var(--vsc-fg)] shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          >
            <div className="px-4 py-3 text-[14px] font-semibold">
              Large Upload Detected
            </div>
            <div className="px-4 pb-3 text-[13px] text-[var(--vsc-fg-muted)]">
              You&apos;re about to upload{' '}
              <strong className="text-[var(--vsc-fg)]">
                {pendingUpload.files.length.toLocaleString()} files
              </strong>
              . Uploading hundreds of files at once may impact your browser. For
              large uploads, consider using SFTP instead.
            </div>
            <div className="flex justify-end gap-2 px-4 py-3">
              <button
                onClick={() => setPendingUpload(null)}
                className="cursor-pointer rounded-[3px] border border-[var(--vsc-border)] px-3 py-1 text-[13px] text-[var(--vsc-fg)] hover:bg-[var(--vsc-hover)]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  uploadFilesToDir(
                    serverId,
                    pendingUpload.dir,
                    pendingUpload.files,
                    () => refreshDir(pendingUpload.dir)
                  )
                  setPendingUpload(null)
                }}
                className="cursor-pointer rounded-[3px] bg-[var(--vsc-accent)] px-3 py-1 text-[13px] text-[var(--vsc-accent-fg)] hover:opacity-90"
              >
                Upload Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move confirmation (VSCode-themed) */}
      {pendingMove && (
        <div
          className="fixed inset-0 z-[120] flex items-start justify-center bg-black/50 pt-[15vh]"
          onClick={() => setPendingMove(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[460px] max-w-[90vw] rounded-[6px] border border-[var(--vsc-border)] bg-[var(--vsc-sidebar)] text-[var(--vsc-fg)] shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          >
            <div className="px-4 py-3 text-[14px] font-semibold">Confirm Move</div>
            <div className="px-4 pb-3 text-[13px] text-[var(--vsc-fg-muted)]">
              Are you sure you want to move{' '}
              <strong className="text-[var(--vsc-fg)]">
                {pendingMove.sources.length === 1
                  ? basenamePath(pendingMove.sources[0])
                  : `${pendingMove.sources.length} items`}
              </strong>{' '}
              into{' '}
              <strong className="text-[var(--vsc-fg)]">
                {pendingMove.destDir === '/'
                  ? 'the root directory'
                  : basenamePath(pendingMove.destDir)}
              </strong>
              ?
            </div>
            <div className="px-4 pb-1">
              <label className="flex w-fit cursor-pointer items-center gap-2 text-[12px] text-[var(--vsc-fg-muted)]">
                <input
                  type="checkbox"
                  checked={moveDontAsk}
                  onChange={(e) => setMoveDontAsk(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--vsc-accent)]"
                />
                Do not ask me again
              </label>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3">
              <button
                onClick={() => setPendingMove(null)}
                className="cursor-pointer rounded-[3px] border border-[var(--vsc-border)] px-3 py-1 text-[13px] text-[var(--vsc-fg)] hover:bg-[var(--vsc-hover)]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (moveDontAsk)
                    useVscodeSettings.getState().set('confirmMove', false)
                  void executeMove(pendingMove.sources, pendingMove.destDir)
                  setPendingMove(null)
                }}
                className="cursor-pointer rounded-[3px] bg-[var(--vsc-accent)] px-3 py-1 text-[13px] text-[var(--vsc-accent-fg)] hover:opacity-90"
              >
                Move
              </button>
            </div>
          </div>
        </div>
      )}
    </TreeContext.Provider>
  )
}
