'use client'

import { useTheme } from 'next-themes'
import { Monitor, Moon, Sun } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useEffect, useState } from 'react'
import Image from 'next/image'

const SpringracksIcon = ({ className }: { className?: string }) => (
  <Image
    src="/app/images/springracksicon.png"
    alt="Springracks"
    width={20}
    height={20}
    className={className}
  />
)

const themeOptions = [
  {
    value: 'light',
    label: 'Light',
    description: 'Default light theme',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Default dark theme',
    icon: Moon,
  },
  {
    value: 'springracks',
    label: 'Springracks',
    description:
      'Pretend that you’re using a verified hosting provider like Springracks Hosting so don’t get killed by the hosting gestapo',
    icon: SpringracksIcon,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Adapts to your system preference',
    icon: Monitor,
  },
]

export default function ThemeSettingsBox() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="rounded-lg border bg-card p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold">Theme</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Select your preferred theme for the panel
          </p>
        </div>
        <div className="h-40 animate-pulse bg-muted/20 rounded-md" />
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <div className="mb-6">
        <h2 className="text-xl font-semibold">Theme</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Select your preferred theme for the panel
        </p>
      </div>

      <RadioGroup value={theme} onValueChange={setTheme}>
        <div className="space-y-3">
          {themeOptions.map((option) => {
            const Icon = option.icon
            return (
              <div
                key={option.value}
                className="relative flex items-start space-x-3 rounded-lg border p-4 hover:bg-accent/50 transition-colors cursor-pointer"
                onClick={() => setTheme(option.value)}
              >
                <RadioGroupItem value={option.value} id={option.value} />
                <div className="flex-1 flex items-start gap-3">
                  <div className="mt-0.5">
                    <Icon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <Label
                      htmlFor={option.value}
                      className="text-sm font-medium cursor-pointer"
                    >
                      {option.label}
                    </Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {option.description}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </RadioGroup>
    </div>
  )
}
