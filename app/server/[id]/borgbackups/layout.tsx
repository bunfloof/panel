'use client'

import BorgTerminal from './components/BorgTerminal'

interface BorgBackupsLayoutProps {
  children: React.ReactNode
}

export default function BorgBackupsLayout({
  children,
}: BorgBackupsLayoutProps) {
  return (
    <div className="relative">
      {/* Main content area */}
      <div className="">{children}</div>

      {/* Terminal Console */}
      <BorgTerminal />
    </div>
  )
}
