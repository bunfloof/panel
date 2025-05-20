import React from 'react'

interface ScreenBlockProps {
  title: string
  message: string
  image?: React.ReactNode // Using ReactNode for flexibility instead of SVG src
  children?: React.ReactNode
}

export function ScreenBlock({ title, message, image, children }: ScreenBlockProps) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="max-w-md text-center">
        {image && <div className="mb-8 flex justify-center">{image}</div>}
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="mt-4 text-muted-foreground">{message}</p>
        {children && <div className="mt-6">{children}</div>}
      </div>
    </div>
  )
} 