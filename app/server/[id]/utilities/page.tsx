'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowRightLeft, ChevronRight, Package } from 'lucide-react'

interface UtilityItem {
  name: string
  description: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
}

// GeyserMC logo, rendered like a lucide icon so it slots into the list.
function GeyserIcon({ className }: { className?: string }) {
  return (
    <img
      src="/app/images/geyser/geyserlogo.png"
      alt=""
      className={`object-contain ${className ?? ''}`}
    />
  )
}

export default function UtilitiesPage() {
  const params = useParams()
  const serverId = params?.id as string

  const utilities: UtilityItem[] = [
    {
      name: 'Transfer Your Server From Another Host To Here',
      description:
        'Transfer all of your files from an external host to this server.',
      href: `/server/${serverId}/utilities/servertransfer`,
      icon: ArrowRightLeft,
    },
    {
      name: 'Import Curseforge Modpack From Profile Code',
      description:
        'Import a Curseforge modpack onto this server using a profile code.',
      href: `/server/${serverId}/utilities/cfpc`,
      icon: Package,
    },
    {
      name: 'Install GeyserMC for Crossplay Between Bedrock and Java Edition',
      description:
        'Install GeyserMC (and optionally Floodgate) to let Bedrock Edition players join your Java server.',
      href: `/server/${serverId}/utilities/geyser`,
      icon: GeyserIcon,
    },
  ]

  return (
    <div className="container mx-auto p-4 space-y-3 mt-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Utilities</h1>
        <p className="text-muted-foreground">
          A collection of one-off tools to help you manage your
          server.
        </p>
      </div>

      <div className="grid gap-3">
        {utilities.map((utility) => {
          const Icon = utility.icon
          return (
            <Link
              key={utility.href}
              href={utility.href}
              className="group block rounded-lg border bg-card p-4 transition-colors hover:bg-accent/40"
            >
              <div className="flex items-start gap-4">
                <div className="rounded-md border bg-primary-foreground p-2.5 text-foreground/80 group-hover:text-foreground">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-medium leading-tight">
                      {utility.name}
                    </h2>
                    {utility.badge && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        {utility.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {utility.description}
                  </p>
                </div>
                <ChevronRight className="self-center h-6 w-6 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
