import { toast } from 'sonner'
import { VscError, VscLoading } from 'react-icons/vsc'
import { getTheme, VSCODE_UI_FONT } from './themes'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'

/**
 * Show an error toast styled to match the active VSCode theme (instead of the
 * panel's global shadcn toast). Success states intentionally show nothing.
 */
export function vscError(message: string) {
  const t = getTheme(useVscodeSettings.getState().theme)
  const bg = t.editor['editorWidget.background'] || t.ui.sidebar

  toast.custom(
    (id) => (
      <div
        onClick={() => toast.dismiss(id)}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          width: 360,
          maxWidth: '90vw',
          background: bg,
          color: t.ui.fg,
          border: `1px solid ${t.ui.border}`,
          borderLeft: '3px solid #f14c4c',
          borderRadius: 3,
          padding: '10px 12px',
          fontFamily: VSCODE_UI_FONT,
          fontSize: 13,
          lineHeight: 1.4,
          boxShadow: '0 4px 12px rgba(0,0,0,0.36)',
          cursor: 'pointer',
        }}
      >
        <VscError
          size={16}
          style={{ color: '#f14c4c', flexShrink: 0, marginTop: 1 }}
        />
        <span style={{ wordBreak: 'break-word' }}>{message}</span>
      </div>
    ),
    { duration: 6000 }
  )
}

/**
 * Show a themed "in progress" toast with a spinner. Returns the toast id so the
 * caller can dismiss it when the operation finishes.
 */
export function vscInfo(
  message: string,
  opts?: { duration?: number }
): string | number {
  const t = getTheme(useVscodeSettings.getState().theme)
  const bg = t.editor['editorWidget.background'] || t.ui.sidebar

  return toast.custom(
    (id) => (
      <div
        onClick={() => toast.dismiss(id)}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          width: 360,
          maxWidth: '90vw',
          background: bg,
          color: t.ui.fg,
          border: `1px solid ${t.ui.border}`,
          borderLeft: '3px solid #3794ff',
          borderRadius: 3,
          padding: '10px 12px',
          fontFamily: VSCODE_UI_FONT,
          fontSize: 13,
          lineHeight: 1.4,
          boxShadow: '0 4px 12px rgba(0,0,0,0.36)',
          cursor: 'pointer',
        }}
      >
        <VscLoading
          size={16}
          className="animate-spin"
          style={{ color: '#3794ff', flexShrink: 0, marginTop: 1 }}
        />
        <span style={{ wordBreak: 'break-word' }}>{message}</span>
      </div>
    ),
    { duration: opts?.duration ?? 4000 }
  )
}
