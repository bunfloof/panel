import { create } from 'zustand'

export type WordWrap = 'on' | 'off'

export interface VscodeSettings {
  theme: string
  wordWrap: WordWrap
  fontSize: number
  tabSize: number
  minimap: boolean
  autoSave: boolean
  renderWhitespace: 'none' | 'selection' | 'all'
  activityBar: boolean
  explorerOpen: boolean
  terminalFontSize: number
  confirmMove: boolean
}

const DEFAULTS: VscodeSettings = {
  theme: 'github-dark',
  wordWrap: 'off',
  fontSize: 14,
  tabSize: 2,
  minimap: true,
  autoSave: true,
  renderWhitespace: 'selection',
  activityBar: true,
  explorerOpen: true,
  terminalFontSize: 12,
  confirmMove: true,
}

const LS_KEY = 'vscode:settings'

const load = (): VscodeSettings => {
  if (typeof window === 'undefined') return DEFAULTS
  try {
    const raw = window.localStorage.getItem(LS_KEY)
    if (!raw) return DEFAULTS
    return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch {
    return DEFAULTS
  }
}

interface SettingsState extends VscodeSettings {
  set: <K extends keyof VscodeSettings>(key: K, value: VscodeSettings[K]) => void
  reset: () => void
}

const persist = (s: VscodeSettings) => {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(
    LS_KEY,
    JSON.stringify({
      theme: s.theme,
      wordWrap: s.wordWrap,
      fontSize: s.fontSize,
      tabSize: s.tabSize,
      minimap: s.minimap,
      autoSave: s.autoSave,
      renderWhitespace: s.renderWhitespace,
      activityBar: s.activityBar,
      explorerOpen: s.explorerOpen,
      terminalFontSize: s.terminalFontSize,
      confirmMove: s.confirmMove,
    })
  )
}

export const useVscodeSettings = create<SettingsState>((set, get) => ({
  ...load(),
  set: (key, value) => {
    set({ [key]: value } as Pick<SettingsState, typeof key>)
    persist(get())
  },
  reset: () => {
    set({ ...DEFAULTS })
    persist(DEFAULTS)
  },
}))
