'use client'

import React from 'react'
import * as ContextMenuPrimitive from '@radix-ui/react-context-menu'
import { cn } from '@/lib/utils'
import { uiCssVars } from '../lib/themes'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'

export const ContextMenu = ContextMenuPrimitive.Root
export const ContextMenuTrigger = ContextMenuPrimitive.Trigger

export function VscMenuContent({
  className,
  style,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Content>) {
  const theme = useVscodeSettings((s) => s.theme)
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Content
        className={cn(
          // Matches the menu bar's dropdown styling; z above the fullscreen
          // layer (z-60) so right-click menus show in fullscreen.
          'z-[110] min-w-[13rem] overflow-hidden rounded-[5px] border p-1 shadow-[0_2px_12px_rgba(0,0,0,0.45)]',
          className
        )}
        // Don't yank focus back to the trigger row on close — a menu action may
        // mount an inline rename/create input that needs to keep focus.
        onCloseAutoFocus={(e) => e.preventDefault()}
        style={{
          ...uiCssVars(theme),
          background: 'var(--vsc-sidebar)',
          color: 'var(--vsc-fg)',
          borderColor: 'var(--vsc-border)',
          ...style,
        }}
        {...props}
      />
    </ContextMenuPrimitive.Portal>
  )
}

export function VscMenuItem({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Item> & {
  variant?: 'default' | 'destructive'
}) {
  return (
    <ContextMenuPrimitive.Item
      className={cn(
        'relative flex h-[24px] cursor-pointer items-center rounded-[3px] px-2 text-[13px] outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-[var(--vsc-accent)] data-[highlighted]:text-white',
        variant === 'destructive' &&
          'text-red-400 data-[highlighted]:bg-red-500/25 data-[highlighted]:text-red-200',
        className
      )}
      {...props}
    />
  )
}

export function VscMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuPrimitive.Separator>) {
  return (
    <ContextMenuPrimitive.Separator
      className={cn('my-1 h-px bg-[var(--vsc-border)]', className)}
      {...props}
    />
  )
}
