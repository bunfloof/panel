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
export interface FileUploadData {
  loaded: number
  readonly abort: AbortController
  readonly total: number
  readonly startedAt: number // Timestamp when upload started
  lastProgressAt: number // Timestamp of last progress update
  lastLoaded: number // Bytes loaded at last progress update (for speed calc)
  speed: number // Current speed in bytes/sec
}

export interface CompletedUpload {
  name: string
  size: number
  completedAt: number
}

export interface FilesState {
  // State
  directory: string
  selectedFiles: string[]
  uploads: Record<string, FileUploadData>
  completedUploads: CompletedUpload[]
  
  // Upload overlay state
  uploadOverlayMinimized: boolean
  uploadOverlayVisible: boolean

  // Actions
  setDirectory: (directory: string) => void
  setSelectedFiles: (files: string[]) => void
  appendSelectedFile: (file: string) => void
  removeSelectedFile: (file: string) => void
  
  clearFileUploads: () => void
  pushFileUpload: (name: string, data: Omit<FileUploadData, 'startedAt' | 'lastProgressAt' | 'lastLoaded' | 'speed'>) => void
  setUploadProgress: (name: string, loaded: number) => void
  removeFileUpload: (name: string) => void
  cancelFileUpload: (name: string) => void
  markUploadComplete: (name: string) => void
  clearCompletedUploads: () => void
  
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

      pushFileUpload: (name, data) => {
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
            },
          },
          // Auto-show overlay when upload starts
          uploadOverlayVisible: true,
        }))
      },

      setUploadProgress: (name: string, loaded: number) =>
        set((state) => {
          if (!state.uploads[name]) return state

          const now = Date.now()
          const upload = state.uploads[name]
          const timeDelta = (now - upload.lastProgressAt) / 1000 // seconds
          const bytesDelta = loaded - upload.lastLoaded

          // Calculate speed (use smoothing to avoid jumpy values)
          // Only update speed if enough time has passed (100ms minimum)
          let newSpeed = upload.speed
          if (timeDelta >= 0.1) {
            const instantSpeed = bytesDelta / timeDelta
            // Exponential moving average for smoother speed display
            newSpeed = upload.speed === 0 ? instantSpeed : upload.speed * 0.7 + instantSpeed * 0.3
          }

          return {
            uploads: {
              ...state.uploads,
              [name]: {
                ...upload,
                loaded,
                lastProgressAt: timeDelta >= 0.1 ? now : upload.lastProgressAt,
                lastLoaded: timeDelta >= 0.1 ? loaded : upload.lastLoaded,
                speed: newSpeed,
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

      clearCompletedUploads: () => set({ completedUploads: [] }),

      setUploadOverlayMinimized: (minimized: boolean) =>
        set({ uploadOverlayMinimized: minimized }),

      setUploadOverlayVisible: (visible: boolean) => set({ uploadOverlayVisible: visible }),
    }),
    { name: 'files-store' }
  )
)

