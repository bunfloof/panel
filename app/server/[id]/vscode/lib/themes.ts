import type { Monaco } from '@monaco-editor/react'

/** Workbench (chrome) colors applied via CSS variables. */
export interface UiPalette {
  bg: string // editor background
  sidebar: string
  activitybar: string
  tabbar: string
  tabActive: string
  tabInactive: string
  border: string
  fg: string
  fgMuted: string
  accent: string // active borders / status bar background
  accentFg: string
  active: string // selected list row background
  hover: string // hover background
  inputBg: string
  statusBg?: string // status bar background (defaults to accent)
  statusFg?: string // status bar foreground (defaults to accentFg)
}

/** Font stacks chosen to match VSCode as closely as possible. */
export const VSCODE_UI_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "Segoe WPC", system-ui, Ubuntu, "Droid Sans", sans-serif'
export const VSCODE_EDITOR_FONT =
  '"Cascadia Code", "Cascadia Mono", Menlo, Monaco, Consolas, "Droid Sans Mono", "Courier New", monospace'

interface TokenSpec {
  comment: string
  keyword: string
  string: string
  number: string
  type: string
  func: string
  variable: string
  constant: string
  operator: string
  tag: string
  attribute: string
  property: string
  regexp: string
  commentItalic?: boolean
}

export interface ThemeDef {
  id: string
  label: string
  type: 'dark' | 'light'
  base: 'vs' | 'vs-dark'
  tokens: TokenSpec
  editor: Record<string, string>
  ui: UiPalette
}

const hex = (c: string) => c.replace('#', '')

const buildRules = (t: TokenSpec) => {
  const rules: { token: string; foreground?: string; fontStyle?: string }[] = []
  const add = (token: string, color: string, fontStyle?: string) =>
    rules.push({ token, foreground: hex(color), ...(fontStyle ? { fontStyle } : {}) })

  add('comment', t.comment, t.commentItalic ? 'italic' : undefined)
  add('keyword', t.keyword)
  add('keyword.control', t.keyword)
  add('storage', t.keyword)
  add('storage.type', t.keyword)
  add('keyword.operator', t.operator)
  add('operator', t.operator)
  add('delimiter', t.operator)
  add('string', t.string)
  add('string.value.json', t.string)
  add('string.escape', t.regexp)
  add('attribute.value', t.string)
  add('number', t.number)
  add('number.hex', t.number)
  add('constant', t.constant)
  add('constant.language', t.constant)
  add('constant.numeric', t.number)
  add('regexp', t.regexp)
  add('string.regexp', t.regexp)
  add('type', t.type)
  add('type.identifier', t.type)
  add('entity.name.type', t.type)
  add('support.type', t.type)
  add('namespace', t.type)
  add('function', t.func)
  add('entity.name.function', t.func)
  add('support.function', t.func)
  add('variable', t.variable)
  add('variable.parameter', t.variable)
  add('identifier', t.variable)
  add('tag', t.tag)
  add('metatag', t.tag)
  add('attribute.name', t.attribute)
  add('string.key.json', t.property)
  add('key', t.property)
  return rules
}

const editorColors = (
  bg: string,
  fg: string,
  lineNo: string,
  selection: string,
  lineHighlight: string,
  cursor: string,
  widget: string
): Record<string, string> => ({
  'editor.background': bg,
  'editor.foreground': fg,
  'editorLineNumber.foreground': lineNo,
  'editorLineNumber.activeForeground': fg,
  'editor.selectionBackground': selection,
  'editor.inactiveSelectionBackground': selection,
  'editor.lineHighlightBackground': lineHighlight,
  'editorCursor.foreground': cursor,
  'editorWidget.background': widget,
  'editorWidget.border': widget,
  'editor.selectionHighlightBackground': selection,
  'editorIndentGuide.background1': lineNo + '40',
})

export const THEMES: ThemeDef[] = [
  {
    id: 'vs-dark',
    label: 'Dark Modern',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#6A9955',
      keyword: '#569CD6',
      string: '#CE9178',
      number: '#B5CEA8',
      type: '#4EC9B0',
      func: '#DCDCAA',
      variable: '#9CDCFE',
      constant: '#569CD6',
      operator: '#D4D4D4',
      tag: '#569CD6',
      attribute: '#9CDCFE',
      property: '#9CDCFE',
      regexp: '#D16969',
    },
    editor: editorColors('#1F1F1F', '#CCCCCC', '#6E7681', '#264F78', '#2A2A2A', '#AEAFAD', '#202020'),
    ui: {
      bg: '#1F1F1F',
      sidebar: '#181818',
      activitybar: '#181818',
      tabbar: '#181818',
      tabActive: '#1F1F1F',
      tabInactive: '#181818',
      border: '#2B2B2B',
      fg: '#CCCCCC',
      fgMuted: '#9D9D9D',
      accent: '#0078D4',
      accentFg: '#FFFFFF',
      active: '#04395E',
      hover: '#2A2D2E',
      inputBg: '#313131',
    },
  },
  {
    id: 'vs',
    label: 'Light Modern',
    type: 'light',
    base: 'vs',
    tokens: {
      comment: '#008000',
      keyword: '#0000FF',
      string: '#A31515',
      number: '#098658',
      type: '#267F99',
      func: '#795E26',
      variable: '#001080',
      constant: '#0070C1',
      operator: '#000000',
      tag: '#800000',
      attribute: '#E50000',
      property: '#0451A5',
      regexp: '#811F3F',
    },
    editor: editorColors('#FFFFFF', '#3B3B3B', '#6E7681', '#ADD6FF', '#F3F3F3', '#000000', '#F8F8F8'),
    ui: {
      bg: '#FFFFFF',
      sidebar: '#F8F8F8',
      activitybar: '#F8F8F8',
      tabbar: '#F8F8F8',
      tabActive: '#FFFFFF',
      tabInactive: '#ECECEC',
      border: '#E5E5E5',
      fg: '#3B3B3B',
      fgMuted: '#767676',
      accent: '#005FB8',
      accentFg: '#FFFFFF',
      active: '#CCE4F7',
      hover: '#E8E8E8',
      inputBg: '#FFFFFF',
    },
  },
  {
    id: 'github-dark',
    label: 'GitHub Dark Default',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#8B949E',
      keyword: '#FF7B72',
      string: '#A5D6FF',
      number: '#79C0FF',
      type: '#79C0FF',
      func: '#D2A8FF',
      variable: '#FFA657',
      constant: '#79C0FF',
      operator: '#E6EDF3',
      tag: '#7EE787',
      attribute: '#79C0FF',
      property: '#79C0FF',
      regexp: '#A5D6FF',
    },
    editor: editorColors('#0D1117', '#E6EDF3', '#6E7681', '#1F6FEB40', '#6E76811A', '#2F81F7', '#161B22'),
    ui: {
      bg: '#0D1117',
      sidebar: '#010409',
      activitybar: '#0D1117',
      tabbar: '#010409',
      tabActive: '#0D1117',
      tabInactive: '#010409',
      border: '#30363D',
      fg: '#E6EDF3',
      fgMuted: '#7D8590',
      accent: '#1F6FEB',
      accentFg: '#FFFFFF',
      active: '#6E768166',
      hover: '#6E76811A',
      inputBg: '#0D1117',
      statusBg: '#0D1117',
      statusFg: '#7D8590',
    },
  },
  {
    id: 'github-light',
    label: 'GitHub Light Default',
    type: 'light',
    base: 'vs',
    tokens: {
      comment: '#6E7781',
      keyword: '#CF222E',
      string: '#0A3069',
      number: '#0550AE',
      type: '#0550AE',
      func: '#8250DF',
      variable: '#953800',
      constant: '#0550AE',
      operator: '#1F2328',
      tag: '#116329',
      attribute: '#0550AE',
      property: '#0550AE',
      regexp: '#0A3069',
    },
    editor: editorColors('#FFFFFF', '#1F2328', '#8C959F', '#0969DA33', '#EAEEF280', '#0969DA', '#FFFFFF'),
    ui: {
      bg: '#FFFFFF',
      sidebar: '#F6F8FA',
      activitybar: '#FFFFFF',
      tabbar: '#F6F8FA',
      tabActive: '#FFFFFF',
      tabInactive: '#F6F8FA',
      border: '#D0D7DE',
      fg: '#1F2328',
      fgMuted: '#656D76',
      accent: '#0969DA',
      accentFg: '#FFFFFF',
      active: '#AFB8C133',
      hover: '#EAEEF280',
      inputBg: '#FFFFFF',
      statusBg: '#FFFFFF',
      statusFg: '#656D76',
    },
  },
  {
    id: 'github-dark-dimmed',
    label: 'GitHub Dark Dimmed',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#768390',
      keyword: '#F47067',
      string: '#96D0FF',
      number: '#6CB6FF',
      type: '#6CB6FF',
      func: '#DCBDFB',
      variable: '#F69D50',
      constant: '#6CB6FF',
      operator: '#ADBAC7',
      tag: '#8DDB8C',
      attribute: '#6CB6FF',
      property: '#6CB6FF',
      regexp: '#96D0FF',
    },
    editor: editorColors('#22272E', '#ADBAC7', '#636E7B', '#316DCA40', '#636E7B1A', '#539BF5', '#2D333B'),
    ui: {
      bg: '#22272E',
      sidebar: '#1C2128',
      activitybar: '#22272E',
      tabbar: '#1C2128',
      tabActive: '#22272E',
      tabInactive: '#1C2128',
      border: '#444C56',
      fg: '#ADBAC7',
      fgMuted: '#768390',
      accent: '#316DCA',
      accentFg: '#FFFFFF',
      active: '#636E7B66',
      hover: '#636E7B1A',
      inputBg: '#22272E',
      statusBg: '#22272E',
      statusFg: '#768390',
    },
  },
  {
    id: 'monokai',
    label: 'Monokai',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#88846F',
      keyword: '#F92672',
      string: '#E6DB74',
      number: '#AE81FF',
      type: '#66D9EF',
      func: '#A6E22E',
      variable: '#F8F8F2',
      constant: '#AE81FF',
      operator: '#F92672',
      tag: '#F92672',
      attribute: '#A6E22E',
      property: '#A6E22E',
      regexp: '#E6DB74',
    },
    editor: editorColors('#272822', '#F8F8F2', '#90908A', '#49483E', '#3E3D32', '#F8F8F0', '#272822'),
    ui: {
      bg: '#272822',
      sidebar: '#1E1F1C',
      activitybar: '#1E1F1C',
      tabbar: '#1E1F1C',
      tabActive: '#272822',
      tabInactive: '#34352F',
      border: '#1E1F1C',
      fg: '#F8F8F2',
      fgMuted: '#75715E',
      accent: '#A6E22E',
      accentFg: '#272822',
      active: '#49483E',
      hover: '#3E3D32',
      inputBg: '#313428',
      statusBg: '#414339',
      statusFg: '#F8F8F2',
    },
  },
  {
    id: 'dracula',
    label: 'Dracula',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#6272A4',
      keyword: '#FF79C6',
      string: '#F1FA8C',
      number: '#BD93F9',
      type: '#8BE9FD',
      func: '#50FA7B',
      variable: '#F8F8F2',
      constant: '#BD93F9',
      operator: '#FF79C6',
      tag: '#FF79C6',
      attribute: '#50FA7B',
      property: '#8BE9FD',
      regexp: '#F1FA8C',
    },
    editor: editorColors('#282A36', '#F8F8F2', '#6272A4', '#44475A', '#44475A75', '#F8F8F0', '#21222C'),
    ui: {
      bg: '#282A36',
      sidebar: '#21222C',
      activitybar: '#191A21',
      tabbar: '#191A21',
      tabActive: '#282A36',
      tabInactive: '#21222C',
      border: '#191A21',
      fg: '#F8F8F2',
      fgMuted: '#6272A4',
      accent: '#BD93F9',
      accentFg: '#282A36',
      active: '#44475A',
      hover: '#3A3C4E',
      inputBg: '#21222C',
      statusBg: '#191A21',
      statusFg: '#F8F8F2',
    },
  },
  {
    id: 'one-dark-pro',
    label: 'One Dark Pro',
    type: 'dark',
    base: 'vs-dark',
    tokens: {
      comment: '#5C6370',
      keyword: '#C678DD',
      string: '#98C379',
      number: '#D19A66',
      type: '#E5C07B',
      func: '#61AFEF',
      variable: '#E06C75',
      constant: '#D19A66',
      operator: '#56B6C2',
      tag: '#E06C75',
      attribute: '#D19A66',
      property: '#E06C75',
      regexp: '#98C379',
      commentItalic: true,
    },
    editor: editorColors('#282C34', '#ABB2BF', '#636D83', '#3E4451', '#2C313C', '#528BFF', '#21252B'),
    ui: {
      bg: '#282C34',
      sidebar: '#21252B',
      activitybar: '#21252B',
      tabbar: '#21252B',
      tabActive: '#282C34',
      tabInactive: '#21252B',
      border: '#181A1F',
      fg: '#ABB2BF',
      fgMuted: '#5C6370',
      accent: '#528BFF',
      accentFg: '#FFFFFF',
      active: '#2C313A',
      hover: '#2C313C',
      inputBg: '#1B1D23',
      statusBg: '#21252B',
      statusFg: '#9DA5B4',
    },
  },
]

export const getTheme = (id: string): ThemeDef =>
  THEMES.find((t) => t.id === id) || THEMES[0]

let registered = false

/** Register all custom Monaco themes (built-ins vs/vs-dark are re-defined to apply our colors). */
export const registerThemes = (monaco: Monaco) => {
  if (registered) return
  registered = true
  for (const t of THEMES) {
    monaco.editor.defineTheme(t.id, {
      base: t.base,
      inherit: true,
      rules: buildRules(t.tokens),
      colors: t.editor,
    })
  }
}

/** CSS custom properties for the workbench chrome. */
export const uiCssVars = (id: string): React.CSSProperties => {
  const { ui } = getTheme(id)
  return {
    '--vsc-bg': ui.bg,
    '--vsc-sidebar': ui.sidebar,
    '--vsc-activitybar': ui.activitybar,
    '--vsc-tabbar': ui.tabbar,
    '--vsc-tab-active': ui.tabActive,
    '--vsc-tab-inactive': ui.tabInactive,
    '--vsc-border': ui.border,
    '--vsc-fg': ui.fg,
    '--vsc-fg-muted': ui.fgMuted,
    '--vsc-accent': ui.accent,
    '--vsc-accent-fg': ui.accentFg,
    '--vsc-active': ui.active,
    '--vsc-hover': ui.hover,
    '--vsc-input-bg': ui.inputBg,
    '--vsc-status-bg': ui.statusBg ?? ui.accent,
    '--vsc-status-fg': ui.statusFg ?? ui.accentFg,
  } as React.CSSProperties
}

/**
 * Map the active VSCode theme onto the panel's shadcn CSS variables. Wrapping a
 * shadcn-styled component (e.g. the shared upload overlay) in an element with
 * these vars re-themes it to match VSCode without rewriting the component.
 */
export const shadcnOverrideVars = (id: string): React.CSSProperties => {
  const t = getTheme(id)
  const ui = t.ui
  const widget = t.editor['editorWidget.background'] || ui.sidebar
  return {
    '--background': widget,
    '--foreground': ui.fg,
    '--card': widget,
    '--card-foreground': ui.fg,
    '--popover': ui.sidebar,
    '--popover-foreground': ui.fg,
    '--muted': ui.tabInactive,
    '--muted-foreground': ui.fgMuted,
    '--accent': ui.accent,
    '--accent-foreground': ui.accentFg,
    '--border': ui.border,
    '--input': ui.inputBg,
    '--destructive': '#f14c4c',
    '--ring': ui.accent,
  } as React.CSSProperties
}
