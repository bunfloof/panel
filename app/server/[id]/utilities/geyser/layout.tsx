import { Montserrat } from 'next/font/google'

// Geyser's site uses Montserrat — load it scoped to this route so the page
// feels native without touching the panel's global Geist font.
const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
})

export default function GeyserLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <div className={montserrat.className}>{children}</div>
}
