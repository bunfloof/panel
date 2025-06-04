'use client'

import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'

interface EnvironmentVariable {
  id: number
  env_variable: string
  name: string
  description: string
  default_value: string
  user_editable: boolean
  rules: string
  value?: string
}

interface EnvironmentVariablesProps {
  variables: EnvironmentVariable[]
  onChange: (envVariable: string, value: string) => void
  disabled: boolean
}

export function EnvironmentVariables({
  variables,
  onChange,
  disabled,
}: EnvironmentVariablesProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-medium">Environment Variables</h2>
      <div className="w-full overflow-hidden border rounded-lg">
        {/* Table header - hidden on mobile */}
        <div className="hidden md:grid md:grid-cols-12 bg-muted/70 px-4 py-3 border-b">
          <div className="font-medium col-span-4">Name</div>
          <div className="font-medium col-span-8">Value</div>
        </div>

        {/* Table body */}
        <div className="divide-y">
          {variables.map((variable) => (
            <div
              key={variable.env_variable}
              className="p-4 bg-primary-foreground"
            >
              {/* Mobile: Stacked layout */}
              <div className="block md:hidden space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{variable.name}</div>
                  {!variable.user_editable && (
                    <Badge variant="outline" className="text-xs">
                      Read Only
                    </Badge>
                  )}
                </div>

                <Input
                  value={variable.value || ''}
                  onChange={(e) =>
                    onChange(variable.env_variable, e.target.value)
                  }
                  placeholder={variable.default_value}
                  disabled={!variable.user_editable || disabled}
                />

                <div className="text-sm text-muted-foreground">
                  {variable.description}
                </div>
                <div className="text-xs text-muted-foreground">
                  <span className="font-medium">ENV:</span>{' '}
                  {variable.env_variable}
                </div>
              </div>

              {/* Desktop: Table layout */}
              <div className="hidden md:grid md:grid-cols-12 md:gap-4">
                <div className="flex flex-col col-span-4">
                  <div className="flex items-center gap-2">
                    <span>{variable.name}</span>
                    {!variable.user_editable && (
                      <Badge variant="outline" className="text-xs">
                        Read Only
                      </Badge>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground mt-1">
                    ENV: {variable.env_variable}
                  </span>
                </div>

                <div className="space-y-2 col-span-8">
                  <Input
                    value={variable.value || ''}
                    onChange={(e) =>
                      onChange(variable.env_variable, e.target.value)
                    }
                    placeholder={variable.default_value}
                    disabled={!variable.user_editable || disabled}
                  />
                  <div className="text-sm text-muted-foreground">
                    {variable.description}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
