'use client'

import React, { useState } from 'react'
import * as DM from '@radix-ui/react-dropdown-menu'
import { VscCheck, VscChevronRight } from 'react-icons/vsc'
import { useShallow } from 'zustand/react/shallow'
import { cn } from '@/lib/utils'
import { useVscodeStore } from '@/stores/vscodeStore'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { uiCssVars } from '../lib/themes'
import { saveModel } from '../lib/monacoModels'

const fire = (name: string, detail?: unknown) =>
  document.dispatchEvent(new CustomEvent(name, detail ? { detail } : undefined))

const editorAction = (action: string) => fire('vscode:editor-action', { action })

const panelStyle = (theme: string): React.CSSProperties => ({
  ...uiCssVars(theme),
  background: 'var(--vsc-sidebar)',
  color: 'var(--vsc-fg)',
  borderColor: 'var(--vsc-border)',
})

const PANEL_CLASS =
  'z-[80] min-w-[13rem] overflow-hidden rounded-[5px] border p-1 shadow-[0_2px_12px_rgba(0,0,0,0.45)]'

function MenuContent({
  className,
  style,
  ...props
}: React.ComponentProps<typeof DM.Content>) {
  const theme = useVscodeSettings((s) => s.theme)
  return (
    <DM.Portal>
      <DM.Content
        align="start"
        sideOffset={1}
        // Keep focus off the trigger on close so menu actions that open an
        // inline tree input (New File/Folder) don't lose it.
        onCloseAutoFocus={(e) => e.preventDefault()}
        className={cn(PANEL_CLASS, className)}
        style={{ ...panelStyle(theme), ...style }}
        {...props}
      />
    </DM.Portal>
  )
}

const ITEM_CLASS =
  'flex h-[24px] cursor-pointer items-center justify-between gap-8 rounded-[3px] px-2 text-[13px] outline-none select-none data-[highlighted]:bg-[var(--vsc-accent)] data-[highlighted]:text-white data-[disabled]:pointer-events-none data-[disabled]:opacity-40'

function Item({
  children,
  shortcut,
  disabled,
  checked,
  keepOpen,
  onSelect,
}: {
  children: React.ReactNode
  shortcut?: string
  disabled?: boolean
  checked?: boolean
  keepOpen?: boolean
  onSelect?: () => void
}) {
  const hasCheck = checked !== undefined
  return (
    <DM.Item
      disabled={disabled}
      onSelect={(e) => {
        if (keepOpen) e.preventDefault()
        onSelect?.()
      }}
      className={ITEM_CLASS}
    >
      <span className="flex min-w-0 items-center gap-2">
        {hasCheck && (
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
            {checked && <VscCheck className="h-3.5 w-3.5" />}
          </span>
        )}
        <span className="truncate">{children}</span>
      </span>
      {shortcut && (
        <span className="shrink-0 text-[12px] opacity-60">{shortcut}</span>
      )}
    </DM.Item>
  )
}

const Sep = () => <DM.Separator className="my-1 h-px bg-[var(--vsc-border)]" />

function Sub({ label, children }: { label: string; children: React.ReactNode }) {
  const theme = useVscodeSettings((s) => s.theme)
  return (
    <DM.Sub>
      <DM.SubTrigger
        className={cn(
          ITEM_CLASS,
          'data-[state=open]:bg-[var(--vsc-accent)] data-[state=open]:text-white'
        )}
      >
        <span className="truncate">{label}</span>
        <VscChevronRight className="h-3.5 w-3.5 shrink-0" />
      </DM.SubTrigger>
      <DM.Portal>
        <DM.SubContent className={PANEL_CLASS} style={panelStyle(theme)}>
          {children}
        </DM.SubContent>
      </DM.Portal>
    </DM.Sub>
  )
}

const MENU_IDS = ['File', 'Edit', 'Selection', 'View'] as const
type MenuId = (typeof MENU_IDS)[number]

export default function MenuBar() {
  const [open, setOpen] = useState<MenuId | null>(null)

  const { wordWrap, minimap, activityBar, explorerOpen, setSetting } =
    useVscodeSettings(
      useShallow((s) => ({
        wordWrap: s.wordWrap,
        minimap: s.minimap,
        activityBar: s.activityBar,
        explorerOpen: s.explorerOpen,
        setSetting: s.set,
      }))
    )

  const {
    terminalOpen,
    setTerminalOpen,
    splitActiveEditor,
    mergeGroupsToOne,
    closeAllEditors,
    openSettings,
    groupCount,
  } = useVscodeStore(
    useShallow((s) => ({
      terminalOpen: s.terminalOpen,
      setTerminalOpen: s.setTerminalOpen,
      splitActiveEditor: s.splitActiveEditor,
      mergeGroupsToOne: s.mergeGroupsToOne,
      closeAllEditors: s.closeAllEditors,
      openSettings: s.openSettings,
      groupCount: s.groups.length,
    }))
  )

  const closeActiveEditor = () => {
    const s = useVscodeStore.getState()
    const g = s.groups.find((x) => x.id === s.activeGroupId)
    if (g?.activePath) s.closeTab(g.id, g.activePath)
  }

  const saveAll = () => {
    const seen = new Set<string>()
    for (const g of useVscodeStore.getState().groups) {
      for (const t of g.tabs) {
        if (t.dirty && !seen.has(t.path)) {
          seen.add(t.path)
          void saveModel(t.path)
        }
      }
    }
  }

  const render = (id: MenuId): React.ReactNode => {
    switch (id) {
      case 'File':
        return (
          <>
            <Item onSelect={() => fire('vscode:new', { type: 'file' })}>
              New File
            </Item>
            <Item onSelect={() => fire('vscode:new', { type: 'folder' })}>
              New Folder
            </Item>
            <Sep />
            <Item shortcut="Ctrl+S" onSelect={() => fire('vscode:save')}>
              Save
            </Item>
            <Item shortcut="Ctrl+K S" onSelect={saveAll}>
              Save All
            </Item>
            <Sep />
            <Item shortcut="Ctrl+W" onSelect={closeActiveEditor}>
              Close Editor
            </Item>
            <Item onSelect={closeAllEditors}>Close All Editors</Item>
            <Sep />
            <Item shortcut="Ctrl+," onSelect={() => openSettings()}>
              Settings
            </Item>
          </>
        )
      case 'Edit':
        return (
          <>
            <Item shortcut="Ctrl+Z" onSelect={() => editorAction('undo')}>
              Undo
            </Item>
            <Item shortcut="Ctrl+Y" onSelect={() => editorAction('redo')}>
              Redo
            </Item>
            <Sep />
            <Item
              shortcut="Ctrl+X"
              onSelect={() => editorAction('editor.action.clipboardCutAction')}
            >
              Cut
            </Item>
            <Item
              shortcut="Ctrl+C"
              onSelect={() => editorAction('editor.action.clipboardCopyAction')}
            >
              Copy
            </Item>
            <Item
              shortcut="Ctrl+V"
              onSelect={() => editorAction('editor.action.clipboardPasteAction')}
            >
              Paste
            </Item>
            <Sep />
            <Item shortcut="Ctrl+F" onSelect={() => editorAction('actions.find')}>
              Find
            </Item>
            <Item
              shortcut="Ctrl+H"
              onSelect={() =>
                editorAction('editor.action.startFindReplaceAction')
              }
            >
              Replace
            </Item>
          </>
        )
      case 'Selection':
        return (
          <>
            <Item
              shortcut="Ctrl+A"
              onSelect={() => editorAction('editor.action.selectAll')}
            >
              Select All
            </Item>
            <Sep />
            <Item onSelect={() => editorAction('editor.action.copyLinesUpAction')}>
              Copy Line Up
            </Item>
            <Item
              onSelect={() => editorAction('editor.action.copyLinesDownAction')}
            >
              Copy Line Down
            </Item>
            <Item onSelect={() => editorAction('editor.action.moveLinesUpAction')}>
              Move Line Up
            </Item>
            <Item
              onSelect={() => editorAction('editor.action.moveLinesDownAction')}
            >
              Move Line Down
            </Item>
            <Sep />
            <Item onSelect={() => editorAction('editor.action.commentLine')}>
              Toggle Line Comment
            </Item>
          </>
        )
      case 'View':
        return (
          <>
            <Item
              shortcut="F1"
              onSelect={() => editorAction('editor.action.quickCommand')}
            >
              Command Palette…
            </Item>
            <Sep />
            <Item
              checked={wordWrap === 'on'}
              keepOpen
              onSelect={() =>
                setSetting('wordWrap', wordWrap === 'on' ? 'off' : 'on')
              }
            >
              Word Wrap
            </Item>
            <Sub label="Appearance">
              <Item
                checked={activityBar}
                keepOpen
                onSelect={() => setSetting('activityBar', !activityBar)}
              >
                Activity Bar
              </Item>
              <Item
                checked={explorerOpen}
                keepOpen
                onSelect={() => setSetting('explorerOpen', !explorerOpen)}
              >
                Explorer
              </Item>
              <Item
                checked={terminalOpen}
                keepOpen
                onSelect={() => setTerminalOpen(!terminalOpen)}
              >
                Panel (Terminal)
              </Item>
              <Item
                checked={minimap}
                keepOpen
                onSelect={() => setSetting('minimap', !minimap)}
              >
                Minimap
              </Item>
            </Sub>
            <Sub label="Editor Layout">
              <Item onSelect={() => splitActiveEditor('row')}>Split Right</Item>
              <Item onSelect={() => splitActiveEditor('column')}>Split Down</Item>
              <Sep />
              <Item disabled={groupCount < 2} onSelect={mergeGroupsToOne}>
                Single
              </Item>
            </Sub>
            <Sep />
            <Item shortcut="Ctrl+," onSelect={() => openSettings()}>
              Settings
            </Item>
          </>
        )
    }
  }

  return (
    <div className="flex items-center">
      {MENU_IDS.map((id) => (
        <DM.Root
          key={id}
          open={open === id}
          onOpenChange={(o) => setOpen(o ? id : null)}
        >
          <DM.Trigger asChild>
            <button
              // Native menubar feel: once a menu is open, hovering another switches.
              onPointerEnter={() => setOpen((prev) => (prev !== null ? id : prev))}
              className={`flex h-[26px] cursor-default items-center rounded-[3px] px-2 text-[13px] outline-none ${
                open === id
                  ? 'bg-white/10 text-[var(--vsc-fg)]'
                  : 'text-[var(--vsc-fg-muted)] hover:text-[var(--vsc-fg)]'
              }`}
            >
              {id}
            </button>
          </DM.Trigger>
          <MenuContent>{render(id)}</MenuContent>
        </DM.Root>
      ))}
    </div>
  )
}
