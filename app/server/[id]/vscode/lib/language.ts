import type { IconType } from 'react-icons'
import {
  VscFile,
  VscFileCode,
  VscJson,
  VscFileMedia,
  VscFileZip,
  VscSettingsGear,
  VscTerminal,
  VscMarkdown,
  VscLock,
} from 'react-icons/vsc'

const ext = (name: string): string => {
  const i = name.lastIndexOf('.')
  return i < 0 ? '' : name.slice(i + 1).toLowerCase()
}

/** Map a filename to a Monaco language id. */
export const monacoLanguageFor = (name: string): string => {
  const lower = name.toLowerCase()

  // Exact filename matches first
  if (lower === 'dockerfile') return 'dockerfile'
  if (lower === 'makefile') return 'makefile'
  if (lower.startsWith('.env')) return 'ini'

  switch (ext(name)) {
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'javascript'
    case 'jsx':
      return 'javascript'
    case 'ts':
      return 'typescript'
    case 'tsx':
      return 'typescript'
    case 'json':
    case 'json5':
    case 'jsonc':
      return 'json'
    case 'html':
    case 'htm':
      return 'html'
    case 'css':
      return 'css'
    case 'scss':
      return 'scss'
    case 'less':
      return 'less'
    case 'php':
      return 'php'
    case 'py':
      return 'python'
    case 'rb':
      return 'ruby'
    case 'go':
      return 'go'
    case 'rs':
      return 'rust'
    case 'java':
      return 'java'
    case 'kt':
    case 'kts':
      return 'kotlin'
    case 'c':
    case 'h':
      return 'c'
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
      return 'cpp'
    case 'cs':
      return 'csharp'
    case 'sh':
    case 'bash':
    case 'zsh':
      return 'shell'
    case 'yml':
    case 'yaml':
      return 'yaml'
    case 'toml':
      return 'ini'
    case 'ini':
    case 'cfg':
    case 'conf':
    case 'properties':
      return 'ini'
    case 'xml':
    case 'svg':
      return 'xml'
    case 'md':
    case 'markdown':
      return 'markdown'
    case 'sql':
      return 'sql'
    case 'lua':
      return 'lua'
    case 'bat':
    case 'cmd':
      return 'bat'
    case 'ps1':
      return 'powershell'
    case 'dockerfile':
      return 'dockerfile'
    default:
      return 'plaintext'
  }
}

const IMAGE_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ico',
])

export const isImageName = (name: string, mimetype?: string): boolean => {
  if (mimetype && mimetype.startsWith('image/') && mimetype !== 'image/svg+xml')
    return true
  return IMAGE_EXTS.has(ext(name))
}

const ARCHIVE_EXTS = new Set([
  'zip',
  'rar',
  'tar',
  'gz',
  'tgz',
  'bz2',
  'xz',
  'zst',
  '7z',
  'br',
  'lz4',
  'jar',
])

export interface FileIconSpec {
  Icon: IconType
  className: string
}

/** Pick a compact, color-coded icon for a file (VSCode-ish). */
export const fileIconFor = (name: string): FileIconSpec => {
  const lower = name.toLowerCase()
  const e = ext(name)

  if (lower === 'dockerfile' || e === 'dockerfile')
    return { Icon: VscSettingsGear, className: 'text-sky-400' }
  if (lower.startsWith('.env') || ['ini', 'cfg', 'conf', 'properties', 'toml'].includes(e))
    return { Icon: VscSettingsGear, className: 'text-zinc-400' }
  if (['key', 'pem', 'lock'].includes(e))
    return { Icon: VscLock, className: 'text-amber-400' }

  if (['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx'].includes(e))
    return { Icon: VscFileCode, className: 'text-yellow-400' }
  if (['json', 'json5', 'jsonc'].includes(e))
    return { Icon: VscJson, className: 'text-amber-300' }
  if (['html', 'htm', 'xml', 'svg', 'vue'].includes(e))
    return { Icon: VscFileCode, className: 'text-orange-400' }
  if (['css', 'scss', 'less'].includes(e))
    return { Icon: VscFileCode, className: 'text-sky-400' }
  if (['php'].includes(e)) return { Icon: VscFileCode, className: 'text-indigo-400' }
  if (['py'].includes(e)) return { Icon: VscFileCode, className: 'text-blue-400' }
  if (['go'].includes(e)) return { Icon: VscFileCode, className: 'text-cyan-400' }
  if (['rs'].includes(e)) return { Icon: VscFileCode, className: 'text-orange-500' }
  if (['java', 'kt', 'kts', 'c', 'cpp', 'cc', 'h', 'hpp', 'cs'].includes(e))
    return { Icon: VscFileCode, className: 'text-red-400' }
  if (['lua'].includes(e)) return { Icon: VscFileCode, className: 'text-blue-500' }

  if (['sh', 'bash', 'zsh', 'bat', 'cmd', 'ps1'].includes(e))
    return { Icon: VscTerminal, className: 'text-green-400' }

  if (['yml', 'yaml'].includes(e))
    return { Icon: VscFileCode, className: 'text-pink-400' }
  if (['md', 'markdown'].includes(e))
    return { Icon: VscMarkdown, className: 'text-blue-300' }
  if (['sql'].includes(e)) return { Icon: VscFileCode, className: 'text-teal-400' }

  if (isImageName(name)) return { Icon: VscFileMedia, className: 'text-purple-400' }
  if (ARCHIVE_EXTS.has(e)) return { Icon: VscFileZip, className: 'text-yellow-500' }
  if (['txt', 'log'].includes(e))
    return { Icon: VscFile, className: 'text-zinc-400' }
  if (e === 'json') return { Icon: VscJson, className: 'text-amber-300' }

  return { Icon: VscFile, className: 'text-zinc-400' }
}
