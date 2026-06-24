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
import { ChevronRight, Folder, FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import {
  useVscodeStore,
  joinPath,
  dirnamePath,
  basenamePath,
  toRootRelative,
} from '@/stores/vscodeStore'
import {
  renameFiles,
  createDirectory,
  deleteFiles,
  saveFileContents,
  getFileDownload,
  FileObject,
} from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { fileIconFor, isImageName } from '../lib/language'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'

const sortEntries = (files: FileObject[]): FileObject[] =>
  [...files].sort((a, b) => {
    if (a.isFile !== b.isFile) return a.isFile ? 1 : -1
    return a.name.localeCompare(b.name)
  })

interface CreatingState {
  dir: string
  type: 'file' | 'folder'
}

interface TreeCtx {
  serverId: string
  openFile: (file: FileObject, path: string) => void
  refreshDir: (dir: string) => void
  moveEntry: (sourcePath: string, destDir: string) => void
  creating: CreatingState | null
  beginCreate: (dir: string, type: 'file' | 'folder') => void
  cancelCreate: () => void
  renaming: string | null
  beginRename: (path: string) => void
  cancelRename: () => void
  deleteEntry: (path: string, isFile: boolean) => void
  dropTarget: string | null
  setDropTarget: (dir: string | null) => void
}

const TreeContext = createContext<TreeCtx | null>(null)
const useTree = () => useContext(TreeContext)!

const ROW_BASE_PADDING = 8
const INDENT = 12

function NameInput({
  initial,
  onSubmit,
  onCancel,
  depth,
}: {
  initial: string
  onSubmit: (value: string) => void
  onCancel: () => void
  depth: number
}) {
  const [value, setValue] = useState(initial)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    ref.current?.focus()
    const dot = initial.lastIndexOf('.')
    if (dot > 0) ref.current?.setSelectionRange(0, dot)
    else ref.current?.select()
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
        } else if (e.key === 'Escape') {
          onCancel()
        }
      }}
      onBlur={() => {
        const v = value.trim()
        if (v && v !== initial) onSubmit(v)
        else onCancel()
      }}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      className="h-[20px] flex-1 min-w-0 rounded-sm border border-[var(--vsc-accent)] bg-[var(--vsc-input-bg)] px-1 text-[13px] text-[var(--vsc-fg)] outline-none"
      style={{ marginLeft: depth * INDENT }}
    />
  )
}

function FileNode({ file, path, depth }: { file: FileObject; path: string; depth: number }) {
  const ctx = useTree()
  const isActive = useVscodeStore((s) => s.activePath === path)
  const isOpen = useVscodeStore((s) => s.tabs.some((t) => t.path === path))
  const prefetchContent = useVscodeStore((s) => s.prefetchContent)
  const renaming = ctx.renaming === path

  const { Icon, className } = fileIconFor(file.name)
  const editable = file.isEditable()
  const image = isImageName(file.name, file.mimetype)
  const canPrefetch = editable && !image
  const parentDir = dirnamePath(path)

  const row = (
    <div
      draggable={!renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/ptero-path', path)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={() => ctx.setDropTarget(null)}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('text/ptero-path')) {
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = 'move'
          ctx.setDropTarget(parentDir)
        }
      }}
      onClick={() => ctx.openFile(file, path)}
      onMouseEnter={() => {
        if (canPrefetch) prefetchContent(path)
      }}
      title={file.name}
      className={`group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-none text-[var(--vsc-fg)] select-none ${
        isActive ? 'bg-[var(--vsc-active)]' : 'hover:bg-[var(--vsc-hover)]'
      }`}
      style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
    >
      <Icon className={`h-4 w-4 shrink-0 ${className}`} />
      <span className={`truncate ${isOpen && !isActive ? 'italic' : ''}`}>
        {file.name}
      </span>
    </div>
  )

  if (renaming) {
    return (
      <div
        className="flex h-[22px] items-center pr-2"
        style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
      >
        <Icon className={`h-4 w-4 shrink-0 ${className}`} />
        <NameInput
          depth={0}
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
              .catch((e) => toast.error(httpErrorToHuman(e)))
          }}
        />
      </div>
    )
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem onClick={() => ctx.openFile(file, path)}>
          Open
        </ContextMenuItem>
        <ContextMenuItem onClick={() => ctx.beginRename(path)}>
          Rename
        </ContextMenuItem>
        <ContextMenuItem
          onClick={async () => {
            try {
              const url = await getFileDownload(ctx.serverId, path)
              window.open(url, '_blank')
            } catch (e) {
              toast.error(httpErrorToHuman(e))
            }
          }}
        >
          Download
        </ContextMenuItem>
        <ContextMenuItem
          onClick={() => {
            navigator.clipboard.writeText(path)
            toast.success('Path copied')
          }}
        >
          Copy Path
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          onClick={() => ctx.deleteEntry(path, true)}
        >
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

function DirNode({ path, depth }: { path: string; depth: number }) {
  const ctx = useTree()
  const name = basenamePath(path)

  const expanded = useVscodeStore((s) => !!s.expanded[path])
  const loading = useVscodeStore((s) => !!s.loadingDirs[path])
  const children = useVscodeStore((s) => s.dirCache[path])
  const dropActive = ctx.dropTarget === path
  const toggleExpanded = useVscodeStore((s) => s.toggleExpanded)
  const prefetchDir = useVscodeStore((s) => s.prefetchDir)
  const loadDir = useVscodeStore((s) => s.loadDir)

  const renaming = ctx.renaming === path

  useEffect(() => {
    if (expanded && children === undefined && !loading) {
      void loadDir(path)
    }
  }, [expanded, children, loading, loadDir, path])

  const row = (
    <div
      draggable={!renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/ptero-path', path)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragEnd={() => ctx.setDropTarget(null)}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('text/ptero-path')) {
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = 'move'
          ctx.setDropTarget(path)
        }
      }}
      onClick={() => toggleExpanded(path)}
      onMouseEnter={() => prefetchDir(path)}
      title={name}
      className="group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-none text-[var(--vsc-fg)] select-none hover:bg-[var(--vsc-hover)]"
      style={{
        paddingLeft: ROW_BASE_PADDING + depth * INDENT,
        ...(dropActive
          ? {
              boxShadow: 'inset 0 0 0 1px var(--vsc-accent)',
              backgroundColor:
                'color-mix(in srgb, var(--vsc-accent) 18%, transparent)',
            }
          : {}),
      }}
    >
      <ChevronRight
        className={`h-4 w-4 shrink-0 opacity-60 transition-transform ${
          expanded ? 'rotate-90' : ''
        }`}
      />
      {expanded ? (
        <FolderOpen className="h-4 w-4 shrink-0 text-sky-300/80" />
      ) : (
        <Folder className="h-4 w-4 shrink-0 text-sky-300/80" />
      )}
      <span className="truncate">{name}</span>
    </div>
  )

  return (
    <div>
      {renaming ? (
        <div
          className="flex h-[22px] items-center pr-2"
          style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
        >
          <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />
          <Folder className="h-4 w-4 shrink-0 text-sky-300/80" />
          <NameInput
            depth={0}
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
                .catch((e) => toast.error(httpErrorToHuman(e)))
            }}
          />
        </div>
      ) : (
        <ContextMenu>
          <ContextMenuTrigger asChild>{row}</ContextMenuTrigger>
          <ContextMenuContent className="w-52">
            <ContextMenuItem onClick={() => ctx.beginCreate(path, 'file')}>
              New File
            </ContextMenuItem>
            <ContextMenuItem onClick={() => ctx.beginCreate(path, 'folder')}>
              New Folder
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={() => ctx.beginRename(path)}>
              Rename
            </ContextMenuItem>
            <ContextMenuItem onClick={() => ctx.refreshDir(path)}>
              Refresh
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => {
                navigator.clipboard.writeText(path)
                toast.success('Path copied')
              }}
            >
              Copy Path
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              variant="destructive"
              onClick={() => ctx.deleteEntry(path, false)}
            >
              Delete
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      )}

      {expanded && (
        <div>
          {ctx.creating?.dir === path && (
            <CreateRow dir={path} type={ctx.creating.type} depth={depth + 1} />
          )}
          <DirChildren
            path={path}
            depth={depth + 1}
            loading={loading}
            entries={children}
          />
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
          250+ entries — use SFTP for the rest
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
        <Folder className="h-4 w-4 shrink-0 text-sky-300/80" />
      ) : (
        <span className="w-4 shrink-0" />
      )}
      <NameInput
        depth={0}
        initial=""
        onCancel={ctx.cancelCreate}
        onSubmit={(value) => {
          ctx.cancelCreate()
          if (type === 'folder') {
            createDirectory(ctx.serverId, dir, value)
              .then(() => ctx.refreshDir(dir))
              .catch((e) => toast.error(httpErrorToHuman(e)))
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
              .catch((e) => toast.error(httpErrorToHuman(e)))
          }
        }}
      />
    </div>
  )
}

interface FileTreeProps {
  serverId: string
  onOpenFile: (file: FileObject, path: string) => void
}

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
  const [dropTarget, setDropTarget] = useState<string | null>(null)

  // Load the root once the store knows which server we're on (avoids the
  // child-effect-before-parent-effect race that left the tree empty).
  useEffect(() => {
    if (storeServerId === serverId) void loadDir('/')
  }, [storeServerId, serverId, loadDir])

  // Toolbar "New File / New Folder" buttons dispatch this event for the root.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { type: 'file' | 'folder' }
      setRenaming(null)
      setCreating({ dir: '/', type: detail.type })
    }
    document.addEventListener('vscode:new', handler)
    return () => document.removeEventListener('vscode:new', handler)
  }, [])

  // Reload a directory in place — keep the old entries visible so the tree
  // never flashes "Loading" during an operation.
  const refreshDir = useCallback(
    (dir: string) => {
      void loadDir(dir, true)
    },
    [loadDir]
  )

  const moveEntry = useCallback(
    async (sourcePath: string, destDir: string) => {
      const sourceParent = dirnamePath(sourcePath)
      const name = basenamePath(sourcePath)
      if (destDir === sourceParent) return
      if (destDir === sourcePath || destDir.startsWith(sourcePath + '/')) {
        toast.error("Can't move a folder into itself")
        return
      }
      const target = joinPath(destDir, name)
      try {
        await renameFiles(serverId, '/', [
          { from: toRootRelative(sourcePath), to: toRootRelative(target) },
        ])
        useVscodeStore.getState().applyPathRename(sourcePath, target)
        setExpanded(destDir, true)
        refreshDir(sourceParent)
        refreshDir(destDir)
        toast.success(`Moved ${name}`)
      } catch (e) {
        toast.error(httpErrorToHuman(e))
      }
    },
    [serverId, refreshDir, setExpanded]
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
          toast.success(`Deleted ${name}`)
        })
        .catch((e) => toast.error(httpErrorToHuman(e)))
    },
    [serverId, refreshDir]
  )

  const ctxValue: TreeCtx = {
    serverId,
    openFile: onOpenFile,
    refreshDir,
    moveEntry,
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
    dropTarget,
    setDropTarget,
  }

  const sorted = rootChildren ? sortEntries(rootChildren.slice(0, 250)) : []
  const rootDropActive = dropTarget === '/'

  return (
    <TreeContext.Provider value={ctxValue}>
      <div
        className="vsc-scroll h-full overflow-auto pb-8"
        style={
          rootDropActive
            ? {
                backgroundColor:
                  'color-mix(in srgb, var(--vsc-accent) 10%, transparent)',
              }
            : undefined
        }
        onDragOver={(e) => {
          // Fires only over empty space (rows stopPropagation on dragover).
          if (e.dataTransfer.types.includes('text/ptero-path')) {
            e.preventDefault()
            setDropTarget('/')
          }
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.types.includes('text/ptero-path')) return
          e.preventDefault()
          const source = e.dataTransfer.getData('text/ptero-path')
          const dest = dropTarget ?? '/'
          setDropTarget(null)
          if (source) moveEntry(source, dest)
        }}
      >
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
              <FileNode
                key={child.key}
                file={child}
                path={childPath}
                depth={0}
              />
            ) : (
              <DirNode key={child.key} path={childPath} depth={0} />
            )
          })
        )}
      </div>
    </TreeContext.Provider>
  )
}
