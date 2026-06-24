'use client'

import React from 'react'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'
import { THEMES } from '../lib/themes'

function Row({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="border-b border-[var(--vsc-border)] py-3">
      <div className="mb-1 text-[13px] font-semibold text-[var(--vsc-fg)]">
        {title}
      </div>
      {description && (
        <div className="mb-2 text-[12px] text-[var(--vsc-fg-muted)]">
          {description}
        </div>
      )}
      {children}
    </div>
  )
}

const selectCls =
  'h-7 rounded-sm border border-[var(--vsc-border)] bg-[var(--vsc-input-bg)] px-2 text-[13px] text-[var(--vsc-fg)] outline-none focus:border-[var(--vsc-accent)]'

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[var(--vsc-fg)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[var(--vsc-accent)]"
      />
      {label}
    </label>
  )
}

export default function SettingsView() {
  const s = useVscodeSettings()

  return (
    <div className="vsc-scroll absolute inset-0 overflow-auto bg-[var(--vsc-bg)] px-6 py-5 text-[var(--vsc-fg)]">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-4 text-lg font-semibold">Settings</h1>

        <Row title="Color Theme" description="The workbench and editor color theme.">
          <select
            className={selectCls}
            value={s.theme}
            onChange={(e) => s.set('theme', e.target.value)}
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Row>

        <Row title="Editor: Word Wrap" description="Controls how lines should wrap.">
          <select
            className={selectCls}
            value={s.wordWrap}
            onChange={(e) =>
              s.set('wordWrap', e.target.value as 'on' | 'off')
            }
          >
            <option value="off">off</option>
            <option value="on">on</option>
          </select>
        </Row>

        <Row
          title="Editor: Font Size"
          description="Controls the font size in pixels."
        >
          <input
            type="number"
            min={8}
            max={40}
            value={s.fontSize}
            onChange={(e) =>
              s.set('fontSize', Math.max(8, Math.min(40, Number(e.target.value))))
            }
            className={`${selectCls} w-20`}
          />
        </Row>

        <Row
          title="Editor: Tab Size"
          description="The number of spaces a tab is equal to."
        >
          <input
            type="number"
            min={1}
            max={8}
            value={s.tabSize}
            onChange={(e) =>
              s.set('tabSize', Math.max(1, Math.min(8, Number(e.target.value))))
            }
            className={`${selectCls} w-20`}
          />
        </Row>

        <Row
          title="Editor: Render Whitespace"
          description="Controls how whitespace characters are rendered."
        >
          <select
            className={selectCls}
            value={s.renderWhitespace}
            onChange={(e) =>
              s.set(
                'renderWhitespace',
                e.target.value as 'none' | 'selection' | 'all'
              )
            }
          >
            <option value="none">none</option>
            <option value="selection">selection</option>
            <option value="all">all</option>
          </select>
        </Row>

        <Row title="Editor: Minimap">
          <Toggle
            checked={s.minimap}
            onChange={(v) => s.set('minimap', v)}
            label="Show the minimap"
          />
        </Row>

        <Row
          title="Files: Auto Save"
          description="Automatically save files a moment after editing."
        >
          <Toggle
            checked={s.autoSave}
            onChange={(v) => s.set('autoSave', v)}
            label="Enable auto save"
          />
        </Row>

        <Row
          title="Files: Confirm Move"
          description="Ask for confirmation before moving files and folders in the explorer."
        >
          <Toggle
            checked={s.confirmMove}
            onChange={(v) => s.set('confirmMove', v)}
            label="Ask before moving files"
          />
        </Row>
      </div>
    </div>
  )
}
