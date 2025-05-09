import { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface CodeProps extends HTMLAttributes<HTMLElement> {
  className?: string
  children: React.ReactNode
}

export function Code({ className, children, ...props }: CodeProps) {
  return (
    <code
      className={cn(
        'relative rounded bg-gray-100 px-[0.3rem] py-[0.2rem] font-mono text-sm text-gray-900',
        className
      )}
      {...props}
    >
      {children}
    </code>
  )
}
