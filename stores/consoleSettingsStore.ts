import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

// Console themes with full color definitions
export type ConsoleTheme =
  | 'dracula'
  | 'monokai'
  | 'nord'
  | 'solarized-dark'
  | 'gruvbox'
  | 'tokyo-night'
  | 'catppuccin'
  | 'one-dark'
  | 'kanagawa-wave'
  | 'homebrew'
  | 'classic-terminal'
  | 'multicraft-light'
  | 'multicraft-dark'

export interface ThemeColors {
  background: string
  foreground: string
  selection: string
  comment: string
  // ANSI colors
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
  // UI colors
  border: string
  inputBg: string
  buttonBg: string
  buttonHover: string
  accentColor: string
}

export const CONSOLE_THEMES: Record<ConsoleTheme, ThemeColors> = {
  dracula: {
    background: '#282a36',
    foreground: '#f8f8f2',
    selection: '#44475a',
    comment: '#6272a4',
    black: '#282a36',
    red: '#ff5555',
    green: '#50fa7b',
    yellow: '#f1fa8c',
    blue: '#bd93f9',
    magenta: '#ff79c6',
    cyan: '#8be9fd',
    white: '#f8f8f2',
    brightBlack: '#6272a4',
    brightRed: '#ff6e6e',
    brightGreen: '#69ff94',
    brightYellow: '#ffffa5',
    brightBlue: '#d6acff',
    brightMagenta: '#ff92df',
    brightCyan: '#a4ffff',
    brightWhite: '#ffffff',
    border: '#6272a4',
    inputBg: '#282a36',
    buttonBg: '#44475a',
    buttonHover: '#4b5563',
    accentColor: '#1ef956',
  },
  monokai: {
    background: '#272822',
    foreground: '#f8f8f2',
    selection: '#49483e',
    comment: '#75715e',
    black: '#272822',
    red: '#f92672',
    green: '#a6e22e',
    yellow: '#f4bf75',
    blue: '#66d9ef',
    magenta: '#ae81ff',
    cyan: '#a1efe4',
    white: '#f8f8f2',
    brightBlack: '#75715e',
    brightRed: '#f92672',
    brightGreen: '#a6e22e',
    brightYellow: '#f4bf75',
    brightBlue: '#66d9ef',
    brightMagenta: '#ae81ff',
    brightCyan: '#a1efe4',
    brightWhite: '#f9f8f5',
    border: '#49483e',
    inputBg: '#272822',
    buttonBg: '#3e3d32',
    buttonHover: '#49483e',
    accentColor: '#a6e22e',
  },
  nord: {
    background: '#2e3440',
    foreground: '#d8dee9',
    selection: '#434c5e',
    comment: '#616e88',
    black: '#3b4252',
    red: '#bf616a',
    green: '#a3be8c',
    yellow: '#ebcb8b',
    blue: '#81a1c1',
    magenta: '#b48ead',
    cyan: '#88c0d0',
    white: '#e5e9f0',
    brightBlack: '#4c566a',
    brightRed: '#bf616a',
    brightGreen: '#a3be8c',
    brightYellow: '#ebcb8b',
    brightBlue: '#81a1c1',
    brightMagenta: '#b48ead',
    brightCyan: '#8fbcbb',
    brightWhite: '#eceff4',
    border: '#4c566a',
    inputBg: '#2e3440',
    buttonBg: '#3b4252',
    buttonHover: '#434c5e',
    accentColor: '#88c0d0',
  },
  'solarized-dark': {
    background: '#002b36',
    foreground: '#839496',
    selection: '#073642',
    comment: '#586e75',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3',
    border: '#073642',
    inputBg: '#002b36',
    buttonBg: '#073642',
    buttonHover: '#094554',
    accentColor: '#2aa198',
  },
  gruvbox: {
    background: '#282828',
    foreground: '#ebdbb2',
    selection: '#504945',
    comment: '#928374',
    black: '#282828',
    red: '#cc241d',
    green: '#98971a',
    yellow: '#d79921',
    blue: '#458588',
    magenta: '#b16286',
    cyan: '#689d6a',
    white: '#a89984',
    brightBlack: '#928374',
    brightRed: '#fb4934',
    brightGreen: '#b8bb26',
    brightYellow: '#fabd2f',
    brightBlue: '#83a598',
    brightMagenta: '#d3869b',
    brightCyan: '#8ec07c',
    brightWhite: '#ebdbb2',
    border: '#504945',
    inputBg: '#282828',
    buttonBg: '#3c3836',
    buttonHover: '#504945',
    accentColor: '#b8bb26',
  },
  'tokyo-night': {
    background: '#1a1b26',
    foreground: '#c0caf5',
    selection: '#33467c',
    comment: '#565f89',
    black: '#15161e',
    red: '#f7768e',
    green: '#9ece6a',
    yellow: '#e0af68',
    blue: '#7aa2f7',
    magenta: '#bb9af7',
    cyan: '#7dcfff',
    white: '#a9b1d6',
    brightBlack: '#414868',
    brightRed: '#f7768e',
    brightGreen: '#9ece6a',
    brightYellow: '#e0af68',
    brightBlue: '#7aa2f7',
    brightMagenta: '#bb9af7',
    brightCyan: '#7dcfff',
    brightWhite: '#c0caf5',
    border: '#414868',
    inputBg: '#1a1b26',
    buttonBg: '#24283b',
    buttonHover: '#33467c',
    accentColor: '#7aa2f7',
  },
  catppuccin: {
    background: '#1e1e2e',
    foreground: '#cdd6f4',
    selection: '#45475a',
    comment: '#6c7086',
    black: '#45475a',
    red: '#f38ba8',
    green: '#a6e3a1',
    yellow: '#f9e2af',
    blue: '#89b4fa',
    magenta: '#f5c2e7',
    cyan: '#94e2d5',
    white: '#bac2de',
    brightBlack: '#585b70',
    brightRed: '#f38ba8',
    brightGreen: '#a6e3a1',
    brightYellow: '#f9e2af',
    brightBlue: '#89b4fa',
    brightMagenta: '#f5c2e7',
    brightCyan: '#94e2d5',
    brightWhite: '#a6adc8',
    border: '#45475a',
    inputBg: '#1e1e2e',
    buttonBg: '#313244',
    buttonHover: '#45475a',
    accentColor: '#cba6f7',
  },
  'one-dark': {
    background: '#282c34',
    foreground: '#abb2bf',
    selection: '#3e4451',
    comment: '#5c6370',
    black: '#282c34',
    red: '#e06c75',
    green: '#98c379',
    yellow: '#e5c07b',
    blue: '#61afef',
    magenta: '#c678dd',
    cyan: '#56b6c2',
    white: '#abb2bf',
    brightBlack: '#5c6370',
    brightRed: '#be5046',
    brightGreen: '#98c379',
    brightYellow: '#d19a66',
    brightBlue: '#61afef',
    brightMagenta: '#c678dd',
    brightCyan: '#56b6c2',
    brightWhite: '#ffffff',
    border: '#3e4451',
    inputBg: '#282c34',
    buttonBg: '#3e4451',
    buttonHover: '#4b5263',
    accentColor: '#98c379',
  },
  // Kanagawa Wave - inspired by "The Great Wave off Kanagawa"
  'kanagawa-wave': {
    background: '#1f1f28',
    foreground: '#dcd7ba',
    selection: '#2d4f67',
    comment: '#727169',
    black: '#090618',
    red: '#c34043',
    green: '#76946a',
    yellow: '#c0a36e',
    blue: '#7e9cd8',
    magenta: '#957fb8',
    cyan: '#6a9589',
    white: '#c8c093',
    brightBlack: '#727169',
    brightRed: '#e82424',
    brightGreen: '#98bb6c',
    brightYellow: '#e6c384',
    brightBlue: '#7fb4ca',
    brightMagenta: '#938aa9',
    brightCyan: '#7aa89f',
    brightWhite: '#dcd7ba',
    border: '#54546d',
    inputBg: '#1f1f28',
    buttonBg: '#2a2a37',
    buttonHover: '#363646',
    accentColor: '#7e9cd8',
  },
  // Homebrew - Classic Apple Terminal green on black
  homebrew: {
    background: '#000000',
    foreground: '#00ff00',
    selection: '#003300',
    comment: '#00aa00',
    black: '#000000',
    red: '#ff0000',
    green: '#00ff00',
    yellow: '#ffff00',
    blue: '#0000ff',
    magenta: '#ff00ff',
    cyan: '#00ffff',
    white: '#00ff00',
    brightBlack: '#007700',
    brightRed: '#ff5555',
    brightGreen: '#55ff55',
    brightYellow: '#ffff55',
    brightBlue: '#5555ff',
    brightMagenta: '#ff55ff',
    brightCyan: '#55ffff',
    brightWhite: '#ffffff',
    border: '#003300',
    inputBg: '#000000',
    buttonBg: '#001a00',
    buttonHover: '#003300',
    accentColor: '#00ff00',
  },
  // Classic Terminal - Pure black with white/green text (OG terminal)
  'classic-terminal': {
    background: '#000000',
    foreground: '#aaaaaa',
    selection: '#333333',
    comment: '#666666',
    black: '#000000',
    red: '#aa0000',
    green: '#00aa00',
    yellow: '#aa5500',
    blue: '#0000aa',
    magenta: '#aa00aa',
    cyan: '#00aaaa',
    white: '#aaaaaa',
    brightBlack: '#555555',
    brightRed: '#ff5555',
    brightGreen: '#55ff55',
    brightYellow: '#ffff55',
    brightBlue: '#5555ff',
    brightMagenta: '#ff55ff',
    brightCyan: '#55ffff',
    brightWhite: '#ffffff',
    border: '#333333',
    inputBg: '#000000',
    buttonBg: '#1a1a1a',
    buttonHover: '#333333',
    accentColor: '#00aa00',
  },
  // Multicraft Light - White background with Multicraft-style syntax highlighting
  'multicraft-light': {
    background: '#ffffff',
    foreground: '#002b36',
    selection: '#e0e0e0',
    comment: '#93a1a1',
    black: '#002b36',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#fdf6e3',
    brightBlack: '#93a1a1',
    brightRed: '#cb4b16',
    brightGreen: '#859900',
    brightYellow: '#b58900',
    brightBlue: '#268bd2',
    brightMagenta: '#6c71c4',
    brightCyan: '#2aa198',
    brightWhite: '#fdf6e3',
    border: '#d0d0d0',
    inputBg: '#f5f5f5',
    buttonBg: '#e8e8e8',
    buttonHover: '#d0d0d0',
    accentColor: '#859900',
  },
  // Multicraft Dark - Pure black background with Multicraft-style colors
  'multicraft-dark': {
    background: '#000000',
    foreground: '#d0d0d0',
    selection: '#264f78',
    comment: '#93a1a1',
    black: '#000000',
    red: '#ff6b6b',
    green: '#98c379',
    yellow: '#e5c07b',
    blue: '#61afef',
    magenta: '#c678dd',
    cyan: '#56d4dd',
    white: '#d0d0d0',
    brightBlack: '#93a1a1',
    brightRed: '#ff8787',
    brightGreen: '#98c379',
    brightYellow: '#e5c07b',
    brightBlue: '#61afef',
    brightMagenta: '#c678dd',
    brightCyan: '#56d4dd',
    brightWhite: '#ffffff',
    border: '#333333',
    inputBg: '#0a0a0a',
    buttonBg: '#1a1a1a',
    buttonHover: '#2a2a2a',
    accentColor: '#56d4dd',
  },
}

// Theme display names
export const THEME_NAMES: Record<ConsoleTheme, string> = {
  dracula: 'Dracula',
  monokai: 'Monokai',
  nord: 'Nord',
  'solarized-dark': 'Solarized Dark',
  gruvbox: 'Gruvbox',
  'tokyo-night': 'Tokyo Night',
  catppuccin: 'Catppuccin',
  'one-dark': 'One Dark',
  'kanagawa-wave': 'Kanagawa Wave',
  homebrew: 'Homebrew',
  'classic-terminal': 'Classic Terminal',
  'multicraft-light': 'Multicraft Light',
  'multicraft-dark': 'Multicraft Dark',
}

interface ConsoleSettingsState {
  // Settings
  theme: ConsoleTheme
  fontSize: number
  zoom: number
  isFullscreen: boolean

  // Actions
  setTheme: (theme: ConsoleTheme) => void
  setFontSize: (size: number) => void
  increaseFontSize: () => void
  decreaseFontSize: () => void
  setZoom: (zoom: number) => void
  increaseZoom: () => void
  decreaseZoom: () => void
  resetZoom: () => void
  setFullscreen: (fullscreen: boolean) => void
  toggleFullscreen: () => void

  // Getters
  getThemeColors: () => ThemeColors
}

export const useConsoleSettingsStore = create<ConsoleSettingsState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial state
        theme: 'dracula',
        fontSize: 13,
        zoom: 100,
        isFullscreen: false,

        // Actions
        setTheme: (theme) => set({ theme }),

        setFontSize: (size) =>
          set({ fontSize: Math.max(8, Math.min(24, size)) }),

        increaseFontSize: () =>
          set((state) => ({
            fontSize: Math.min(24, state.fontSize + 1),
          })),

        decreaseFontSize: () =>
          set((state) => ({
            fontSize: Math.max(8, state.fontSize - 1),
          })),

        setZoom: (zoom) => set({ zoom: Math.max(50, Math.min(200, zoom)) }),

        increaseZoom: () =>
          set((state) => ({
            zoom: Math.min(200, state.zoom + 10),
          })),

        decreaseZoom: () =>
          set((state) => ({
            zoom: Math.max(50, state.zoom - 10),
          })),

        resetZoom: () => set({ zoom: 100 }),

        setFullscreen: (fullscreen) => set({ isFullscreen: fullscreen }),

        toggleFullscreen: () =>
          set((state) => ({ isFullscreen: !state.isFullscreen })),

        // Getters
        getThemeColors: () => CONSOLE_THEMES[get().theme],
      }),
      {
        name: 'console-settings',
        partialize: (state) => ({
          theme: state.theme,
          fontSize: state.fontSize,
          zoom: state.zoom,
        }),
      }
    ),
    { name: 'console-settings-store' }
  )
)
