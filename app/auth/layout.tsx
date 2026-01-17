'use client'

import { Toaster } from '@/components/ui/sonner'
import Image from 'next/image'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="relative flex h-dvh items-center justify-center overflow-hidden">
      {/* Background Image with zoom out animation */}
      <style jsx global>{`
        @keyframes zoom-out {
          from {
            transform: scale(1.1);
          }
          to {
            transform: scale(1);
          }
        }
      `}</style>
      <Image
        src="/app/images/skyline.jpg"
        alt=""
        fill
        priority
        className="object-cover"
        style={{ animation: 'zoom-out 2s ease-out forwards' }}
        quality={90}
      />
      {/* Overlay - lighter on light mode, darker on dark mode */}
      <div className="absolute inset-0 bg-white/20 dark:bg-black/50" />

      <div className="relative z-10 w-full max-w-md px-4">
        {children}
        <p className="mt-8 text-center text-xs text-zinc-700 dark:text-white/70">
          &copy; {new Date().getFullYear()} Pterodactyl
        </p>
      </div>
      <Toaster richColors />
    </div>
  )
}
