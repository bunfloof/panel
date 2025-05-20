import React from 'react'
import { cn } from '@/lib/utils'
import { LoaderCircle } from 'lucide-react'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function Spinner({ size = 'md', className }: SpinnerProps) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  }

  return (
    <LoaderCircle
      className={cn('animate-spin opacity-50', sizeClasses[size], className)}
    />
  )
}
