'use client'

import { Toaster } from '@/components/ui/sonner'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md">
        {children}
        <p className="mt-8 text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Pterodactyl
        </p>
      </div>
      <Toaster richColors />
    </div>
  )
}
