'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/components/ui/context-menu'
import { uiCssVars } from '../lib/themes'
import { useVscodeSettings } from '@/stores/vscodeSettingsStore'

export { ContextMenu, ContextMenuTrigger }

export function VscMenuContent({
  className,
  style,
  ...props
}: React.ComponentProps<typeof ContextMenuContent>) {
  const theme = useVscodeSettings((s) => s.theme)
  return (
    <ContextMenuContent
      className={cn('rounded-[3px] border p-1 shadow-lg', className)}
      style={{
        ...uiCssVars(theme),
        background: 'var(--vsc-sidebar)',
        color: 'var(--vsc-fg)',
        borderColor: 'var(--vsc-border)',
        ...style,
      }}
      {...props}
    />
  )
}

export function VscMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuItem>) {
  return (
    <ContextMenuItem
      className={cn(
        'cursor-pointer rounded-[3px] text-[var(--vsc-fg)] focus:bg-[var(--vsc-accent)] focus:text-white data-[variant=destructive]:text-red-400 data-[variant=destructive]:focus:bg-red-500/20 data-[variant=destructive]:focus:text-red-300',
        className
      )}
      {...props}
    />
  )
}

export function VscMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ContextMenuSeparator>) {
  return (
    <ContextMenuSeparator
      className={cn('bg-[var(--vsc-border)]', className)}
      {...props}
    />
  )
}
