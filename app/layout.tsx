import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import MainNavigation from './components/MainNavigation'
import { Toaster } from '@/components/ui/sonner'

import SubNavigation from './components/SubNavigation'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Furweb Panel',
  description: 'Server management panel for Furweb',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen`}
      >
        <MainNavigation />
        <main>{children}</main>
        <Toaster richColors />
      </body>
    </html>
  )
}
