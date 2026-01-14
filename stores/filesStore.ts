import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

// File Helper Utilities
export const randomInt = (low: number, high: number) => Math.floor(Math.random() * (high - low) + low);

export const cleanDirectoryPath = (path: string) => path.replace(/(\/(\/*))|(^$)/g, '/');

export function fileBitsToString(mode: string, directory: boolean): string {
    const m = parseInt(mode, 8);

    let buf = '';
    'dalTLDpSugct?'.split('').forEach((c, i) => {
        if ((m & (1 << (32 - 1 - i))) !== 0) {
            buf = buf + c;
        }
    });

    if (buf.length === 0) {
        // If the file is directory, make sure it has the directory flag.
        if (directory) {
            buf = 'd';
        } else {
            buf = '-';
        }
    }

    'rwxrwxrwx'.split('').forEach((c, i) => {
        if ((m & (1 << (9 - 1 - i))) !== 0) {
            buf = buf + c;
        } else {
            buf = buf + '-';
        }
    });

    return buf;
}

/**
 * URL-encodes the segments of a path.
 * This allows to use the path as part of a URL while preserving the slashes.
 * @param path the path to encode
 */
export function encodePathSegments(path: string): string {
    return path
        .split('/')
        .map((s) => encodeURIComponent(s))
        .join('/');
}

export function hashToPath(hash: string): string {
    return hash.length > 0 ? decodeURIComponent(hash.substr(1)) : '/';
}

/**
 * Formats a file size for display
 */
export function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

// File Store Types and Implementation
export type UploadStatus = 'preparing' | 'uploading' | 'complete'

export interface FileUploadData {
  loaded: number
  readonly abort: AbortController
  readonly total: number
  readonly startedAt: number // Timestamp when upload started
  lastProgressAt: number // Timestamp of last progress update
  lastLoaded: number // Bytes loaded at last progress update (for speed calc)
  speed: number // Current speed in bytes/sec
  status: UploadStatus // Current upload status
}

export interface CompletedUpload {
  name: string
  size: number
  completedAt: number
}

export interface FailedUpload {
  name: string
  size: number
  error: string
  failedAt: number
}

export interface FilesState {
  // State
  directory: string
  selectedFiles: string[]
  uploads: Record<string, FileUploadData>
  completedUploads: CompletedUpload[]
  failedUploads: FailedUpload[]

  // Upload overlay state
  uploadOverlayMinimized: boolean
  uploadOverlayVisible: boolean

  // Actions
  setDirectory: (directory: string) => void
  setSelectedFiles: (files: string[]) => void
  appendSelectedFile: (file: string) => void
  removeSelectedFile: (file: string) => void

  clearFileUploads: () => void
  pushFileUpload: (name: string, data: Omit<FileUploadData, 'startedAt' | 'lastProgressAt' | 'lastLoaded' | 'speed' | 'status'>, status?: UploadStatus) => void
  pushFileUploadsBatch: (uploads: Array<{ name: string; data: Omit<FileUploadData, 'startedAt' | 'lastProgressAt' | 'lastLoaded' | 'speed' | 'status'>; status?: UploadStatus }>) => void
  setUploadProgress: (name: string, loaded: number) => void
  setUploadStatus: (name: string, status: UploadStatus) => void
  removeFileUpload: (name: string) => void
  cancelFileUpload: (name: string) => void
  markUploadComplete: (name: string) => void
  markUploadFailed: (name: string, error: string) => void
  clearCompletedUploads: () => void
  clearFailedUploads: () => void
  removeFailedUpload: (name: string) => void

  // Overlay actions
  setUploadOverlayMinimized: (minimized: boolean) => void
  setUploadOverlayVisible: (visible: boolean) => void
}

export const useFilesStore = create<FilesState>()(
  devtools(
    (set) => ({
      // Initial state
      directory: '/',
      selectedFiles: [],
      uploads: {},
      completedUploads: [],
      failedUploads: [],
      uploadOverlayMinimized: false,
      uploadOverlayVisible: false,

      // Actions
      setDirectory: (directory: string) =>
        set({ directory: cleanDirectoryPath(directory) }),

      setSelectedFiles: (files: string[]) => set({ selectedFiles: files }),

      appendSelectedFile: (file: string) =>
        set((state) => ({
          selectedFiles: state.selectedFiles.filter((f) => f !== file).concat(file),
        })),

      removeSelectedFile: (file: string) =>
        set((state) => ({
          selectedFiles: state.selectedFiles.filter((f) => f !== file),
        })),

      clearFileUploads: () =>
        set((state) => {
          // Abort all in-flight uploads
          Object.values(state.uploads).forEach((upload) => upload.abort.abort())
          return { uploads: {} }
        }),

      pushFileUpload: (name, data, status = 'uploading') => {
        const now = Date.now()
        set((state) => ({
          uploads: {
            ...state.uploads,
            [name]: {
              ...data,
              startedAt: now,
              lastProgressAt: now,
              lastLoaded: 0,
              speed: 0,
              status,
            },
          },
          // Auto-show overlay when upload starts
          uploadOverlayVisible: true,
        }))
      },

      // Batch add uploads in a single state update (for large folder uploads)
      pushFileUploadsBatch: (uploads) => {
        const now = Date.now()
        set((state) => {
          const newUploads = { ...state.uploads }
          for (const { name, data, status = 'preparing' } of uploads) {
            newUploads[name] = {
              ...data,
              startedAt: now,
              lastProgressAt: now,
              lastLoaded: 0,
              speed: 0,
              status,
            }
          }
          return {
            uploads: newUploads,
            uploadOverlayVisible: true,
          }
        })
      },

      setUploadProgress: (name: string, loaded: number) =>
        set((state) => {
          if (!state.uploads[name]) return state

          const now = Date.now()
          const upload = state.uploads[name]
          const timeDelta = (now - upload.lastProgressAt) / 1000 // seconds

          // Throttle progress updates to max 5 per second per file (200ms minimum)
          // Always update if this is the final progress (loaded >= total)
          const isFinalUpdate = loaded >= upload.total
          if (!isFinalUpdate && timeDelta < 0.2) {
            return state // Skip update - too frequent
          }

          const bytesDelta = loaded - upload.lastLoaded

          // Calculate speed with exponential moving average
          let newSpeed = upload.speed
          if (timeDelta > 0) {
            const instantSpeed = bytesDelta / timeDelta
            newSpeed = upload.speed === 0 ? instantSpeed : upload.speed * 0.7 + instantSpeed * 0.3
          }

          return {
            uploads: {
              ...state.uploads,
              [name]: {
                ...upload,
                loaded,
                lastProgressAt: now,
                lastLoaded: loaded,
                speed: newSpeed,
                status: 'uploading',
              },
            },
          }
        }),

      setUploadStatus: (name: string, status: UploadStatus) =>
        set((state) => {
          if (!state.uploads[name]) return state
          return {
            uploads: {
              ...state.uploads,
              [name]: {
                ...state.uploads[name],
                status,
              },
            },
          }
        }),

      removeFileUpload: (name: string) =>
        set((state) => {
          const newUploads = { ...state.uploads }
          delete newUploads[name]
          return { uploads: newUploads }
        }),

      cancelFileUpload: (name: string) =>
        set((state) => {
          if (!state.uploads[name]) return state

          // Abort the request if it is still in flight
          state.uploads[name].abort.abort()

          const newUploads = { ...state.uploads }
          delete newUploads[name]
          return { uploads: newUploads }
        }),

      markUploadComplete: (name: string) =>
        set((state) => {
          const upload = state.uploads[name]
          if (!upload) return state

          const newUploads = { ...state.uploads }
          delete newUploads[name]

          return {
            uploads: newUploads,
            completedUploads: [
              { name, size: upload.total, completedAt: Date.now() },
              ...state.completedUploads,
            ].slice(0, 50), // Keep last 50 completed uploads
          }
        }),

      markUploadFailed: (name: string, error: string) =>
        set((state) => {
          const upload = state.uploads[name]
          if (!upload) return state

          const newUploads = { ...state.uploads }
          delete newUploads[name]

          return {
            uploads: newUploads,
            failedUploads: [
              { name, size: upload.total, error, failedAt: Date.now() },
              ...state.failedUploads,
            ].slice(0, 50), // Keep last 50 failed uploads
          }
        }),

      clearCompletedUploads: () => set({ completedUploads: [] }),

      clearFailedUploads: () => set({ failedUploads: [] }),

      removeFailedUpload: (name: string) =>
        set((state) => ({
          failedUploads: state.failedUploads.filter((f) => f.name !== name),
        })),

      setUploadOverlayMinimized: (minimized: boolean) =>
        set({ uploadOverlayMinimized: minimized }),

      setUploadOverlayVisible: (visible: boolean) => set({ uploadOverlayVisible: visible }),
    }),
    { name: 'files-store' }
  )
)

