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
}

export interface FilesState {
  // State
  directory: string
  selectedFiles: string[]
  uploads: Record<string, FileUploadData>

  // Actions
  setDirectory: (directory: string) => void
  setSelectedFiles: (files: string[]) => void
  appendSelectedFile: (file: string) => void
  removeSelectedFile: (file: string) => void
  
  clearFileUploads: () => void
  pushFileUpload: (name: string, data: FileUploadData) => void
  setUploadProgress: (name: string, loaded: number) => void
  removeFileUpload: (name: string) => void
  cancelFileUpload: (name: string) => void
}

export const useFilesStore = create<FilesState>()(
  devtools(
    (set) => ({
      // Initial state
      directory: '/',
      selectedFiles: [],
      uploads: {},
      
      // Actions
      setDirectory: (directory: string) => 
        set({ directory: cleanDirectoryPath(directory) }),
      
      setSelectedFiles: (files: string[]) => 
        set({ selectedFiles: files }),
      
      appendSelectedFile: (file: string) => 
        set((state) => ({
          selectedFiles: state.selectedFiles.filter(f => f !== file).concat(file)
        })),
      
      removeSelectedFile: (file: string) => 
        set((state) => ({
          selectedFiles: state.selectedFiles.filter(f => f !== file)
        })),
      
      clearFileUploads: () => 
        set((state) => {
          // Abort all in-flight uploads
          Object.values(state.uploads).forEach(upload => upload.abort.abort())
          return { uploads: {} }
        }),
      
      pushFileUpload: (name: string, data: FileUploadData) => 
        set((state) => ({
          uploads: { ...state.uploads, [name]: data }
        })),
      
      setUploadProgress: (name: string, loaded: number) => 
        set((state) => {
          if (!state.uploads[name]) return state
          
          return {
            uploads: {
              ...state.uploads,
              [name]: {
                ...state.uploads[name],
                loaded
              }
            }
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
    }),
    { name: 'files-store' }
  )
)

