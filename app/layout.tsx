import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { AuthGuard } from '@/components/auth/AuthGuard'
import { Toaster } from 'sonner'
import { PageTitleUpdater } from '@/components/PageTitleUpdater'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Pterodactyl Panel',
  description: 'Server management panel for Pterodactyl',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased font-sans`}
      >
        <PageTitleUpdater />
        <AuthGuard>{children}</AuthGuard>
        <Toaster />
      </body>
    </html>
  )
}
