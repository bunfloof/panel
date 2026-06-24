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
    // Select the basename (without extension) like VSCode does.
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
      className="h-[20px] flex-1 min-w-0 rounded-sm border border-sky-500 bg-[#1e1e1e] px-1 text-[13px] text-zinc-100 outline-none"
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

  const row = (
    <div
      draggable={!renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/ptero-path', path)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => ctx.openFile(file, path)}
      onMouseEnter={() => {
        if (canPrefetch) prefetchContent(path)
      }}
      title={file.name}
      className={`group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-none select-none ${
        isActive
          ? 'bg-[#37373d] text-white'
          : 'text-zinc-300 hover:bg-[#2a2d2e]'
      }`}
      style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT + 16 }}
    >
      <Icon className={`h-4 w-4 shrink-0 ${className}`} />
      <span className={`truncate ${isOpen && !isActive ? 'text-zinc-100' : ''}`}>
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
            const parent = dirnamePath(path)
            renameFiles(ctx.serverId, parent, [{ from: file.name, to: value }])
              .then(() => {
                useVscodeStore
                  .getState()
                  .applyPathRename(path, joinPath(parent, value))
                ctx.refreshDir(parent)
              })
              .catch(() => toast.error('Failed to rename file'))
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
            } catch {
              toast.error('Failed to get download link')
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
  const toggleExpanded = useVscodeStore((s) => s.toggleExpanded)
  const prefetchDir = useVscodeStore((s) => s.prefetchDir)
  const loadDir = useVscodeStore((s) => s.loadDir)

  const [dragOver, setDragOver] = useState(false)
  const renaming = ctx.renaming === path

  // When expanded but children not yet loaded, fetch them.
  useEffect(() => {
    if (expanded && children === undefined && !loading) {
      void loadDir(path)
    }
  }, [expanded, children, loading, loadDir, path])

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    const source = e.dataTransfer.getData('text/ptero-path')
    if (source) ctx.moveEntry(source, path)
  }

  const row = (
    <div
      draggable={!renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/ptero-path', path)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('text/ptero-path')) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          if (!dragOver) setDragOver(true)
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      onClick={() => toggleExpanded(path)}
      onMouseEnter={() => prefetchDir(path)}
      title={name}
      className={`group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] leading-none text-zinc-300 select-none hover:bg-[#2a2d2e] ${
        dragOver ? 'bg-[#062f4a] ring-1 ring-inset ring-sky-500' : ''
      }`}
      style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
    >
      <ChevronRight
        className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${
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
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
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
                .catch(() => toast.error('Failed to rename folder'))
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
        className="py-0.5 text-[12px] text-zinc-500"
        style={{ paddingLeft: ROW_BASE_PADDING + depth * INDENT }}
      >
        Loading…
      </div>
    ) : null
  }

  if (entries.length === 0) {
    return (
      <div
        className="py-0.5 text-[12px] italic text-zinc-600"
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
              .catch(() => toast.error('Failed to create folder'))
          } else {
            const newPath = joinPath(dir, value)
            saveFileContents(ctx.serverId, newPath, '')
              .then(() => {
                useVscodeStore.getState().setCachedContent(newPath, '')
                ctx.refreshDir(dir)
                ctx.openFile(
                  // Minimal synthetic FileObject for opening a brand-new file.
                  {
                    name: value,
                    isFile: true,
                    mimetype: 'text/plain',
                    isEditable: () => true,
                  } as unknown as FileObject,
                  newPath
                )
              })
              .catch(() => toast.error('Failed to create file'))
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
  const { rootChildren, rootLoading, loadDir, invalidateDir, setExpanded } =
    useVscodeStore(
      useShallow((s) => ({
        rootChildren: s.dirCache['/'],
        rootLoading: !!s.loadingDirs['/'],
        loadDir: s.loadDir,
        invalidateDir: s.invalidateDir,
        setExpanded: s.setExpanded,
      }))
    )

  const [creating, setCreating] = useState<CreatingState | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [rootDragOver, setRootDragOver] = useState(false)

  useEffect(() => {
    void loadDir('/')
  }, [loadDir])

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

  const refreshDir = useCallback(
    (dir: string) => {
      invalidateDir(dir)
      void loadDir(dir, true)
    },
    [invalidateDir, loadDir]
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
      } catch {
        toast.error(`Failed to move ${name}`)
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
        .catch(() => toast.error(`Failed to delete ${name}`))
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
  }

  const sorted = rootChildren ? sortEntries(rootChildren.slice(0, 250)) : []

  return (
    <TreeContext.Provider value={ctxValue}>
      <div
        className={`h-full overflow-auto pb-8 ${
          rootDragOver ? 'bg-[#062f4a]/30' : ''
        }`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('text/ptero-path')) {
            e.preventDefault()
            setRootDragOver(true)
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setRootDragOver(false)
        }}
        onDrop={(e) => {
          // Only handle drops that land directly on the root background.
          if (e.currentTarget !== e.target) return
          e.preventDefault()
          setRootDragOver(false)
          const source = e.dataTransfer.getData('text/ptero-path')
          if (source) moveEntry(source, '/')
        }}
      >
        {creating?.dir === '/' && (
          <CreateRow dir="/" type={creating.type} depth={0} />
        )}

        {rootChildren === undefined ? (
          rootLoading ? (
            <div className="px-3 py-2 text-[12px] text-zinc-500">Loading…</div>
          ) : null
        ) : sorted.length === 0 && !creating ? (
          <div className="px-3 py-2 text-[12px] italic text-zinc-600">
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
