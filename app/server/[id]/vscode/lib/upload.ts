import axios from 'axios'
import { getFileUploadUrl, createDirectory } from '@/api/server/files'
import { httpErrorToHuman } from '@/api/http'
import { useFilesStore } from '@/stores/filesStore'

export const LARGE_UPLOAD_THRESHOLD = 100

export interface FileWithPath {
  file: File
  path: string // relative path including filename, e.g. "folder/sub/file.txt"
}

async function readDirectoryRecursively(
  entry: FileSystemDirectoryEntry,
  basePath = ''
): Promise<FileWithPath[]> {
  const files: FileWithPath[] = []
  const reader = entry.createReader()

  const readAll = async (): Promise<FileSystemEntry[]> => {
    const entries: FileSystemEntry[] = []
    let batch: FileSystemEntry[]
    do {
      batch = await new Promise((resolve, reject) =>
        reader.readEntries(resolve, reject)
      )
      entries.push(...batch)
    } while (batch.length > 0)
    return entries
  }

  for (const child of await readAll()) {
    const childPath = basePath ? `${basePath}/${child.name}` : child.name
    if (child.isFile) {
      const fe = child as FileSystemFileEntry
      const file = await new Promise<File>((resolve, reject) =>
        fe.file(resolve, reject)
      )
      files.push({ file, path: childPath })
    } else if (child.isDirectory) {
      files.push(
        ...(await readDirectoryRecursively(
          child as FileSystemDirectoryEntry,
          childPath
        ))
      )
    }
  }
  return files
}

export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<FileWithPath[]> {
  const files: FileWithPath[] = []
  const entries: { entry: FileSystemEntry | null; file: File | null }[] = []

  // Collect synchronously — items is cleared after the event tick.
  for (let i = 0; i < dataTransfer.items.length; i++) {
    const item = dataTransfer.items[i]
    if (item.kind !== 'file') continue
    entries.push({ entry: item.webkitGetAsEntry?.() || null, file: item.getAsFile() })
  }

  for (const { entry, file } of entries) {
    if (entry) {
      if (entry.isDirectory) {
        files.push(
          ...(await readDirectoryRecursively(
            entry as FileSystemDirectoryEntry,
            entry.name
          ))
        )
      } else if (entry.isFile) {
        const fe = entry as FileSystemFileEntry
        const obj = await new Promise<File>((resolve, reject) =>
          fe.file(resolve, reject)
        )
        files.push({ file: obj, path: obj.name })
      }
    } else if (file) {
      files.push({ file, path: file.name })
    }
  }
  return files
}

/**
 * Upload files (and nested folders) into `baseDir` on the server. Reuses the
 * panel's global upload overlay via the shared files store.
 */
export function uploadFilesToDir(
  serverId: string,
  baseDir: string,
  filesWithPaths: FileWithPath[],
  onComplete?: () => void
) {
  if (filesWithPaths.length === 0) return

  const {
    pushFileUploadsBatch,
    setUploadProgress,
    setUploadStatus,
    markUploadComplete,
    markUploadFailed,
  } = useFilesStore.getState()

  const dirPromises = new Map<string, Promise<void>>()
  const ensureDirectory = async (dirPath: string): Promise<void> => {
    if (!dirPath) return
    if (dirPromises.has(dirPath)) return dirPromises.get(dirPath)!
    const parts = dirPath.split('/')
    const name = parts.pop()!
    const parentPath = parts.join('/')
    if (parentPath) await ensureDirectory(parentPath)
    const root = baseDir === '/' ? `/${parentPath}` : `${baseDir}/${parentPath}`
    const promise = createDirectory(serverId, root || '/', name).catch(() => {})
    dirPromises.set(dirPath, promise)
    return promise
  }

  const prepared = filesWithPaths.map(({ file, path }) => {
    const controller = new AbortController()
    const parts = path.split('/')
    parts.pop()
    const relativeDirPath = parts.join('/')
    const targetDir =
      relativeDirPath.length > 0
        ? baseDir === '/'
          ? `/${relativeDirPath}`
          : `${baseDir}/${relativeDirPath}`
        : baseDir
    return { file, displayName: path, controller, relativeDirPath, targetDir }
  })

  pushFileUploadsBatch(
    prepared.map(({ displayName, controller, file }) => ({
      name: displayName,
      data: { abort: controller, loaded: 0, total: file.size },
      status: 'preparing' as const,
    }))
  )

  const tasks = prepared.map(
    ({ file, displayName, controller, relativeDirPath, targetDir }) =>
      async () => {
        try {
          if (relativeDirPath) await ensureDirectory(relativeDirPath)
          setUploadStatus(displayName, 'uploading')
          const url = await getFileUploadUrl(serverId)
          await axios.post(
            url,
            { files: file },
            {
              signal: controller.signal,
              headers: { 'Content-Type': 'multipart/form-data' },
              params: { directory: targetDir },
              onUploadProgress: (data) =>
                setUploadProgress(displayName, data.loaded),
            }
          )
          markUploadComplete(displayName)
          return true
        } catch (error) {
          if (axios.isCancel(error) || (error as { code?: string })?.code === 'ERR_CANCELED')
            return false
          markUploadFailed(displayName, httpErrorToHuman(error))
          return false
        }
      }
  )

  Promise.all(tasks.map((fn) => fn())).then((results) => {
    if (results.some(Boolean) && onComplete) onComplete()
  })
}
