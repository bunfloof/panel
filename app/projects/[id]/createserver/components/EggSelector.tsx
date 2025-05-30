'use client'

import { Square, CheckSquare } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'

type Egg = {
  attributes: {
    id: number
    name: string
    description: string
  }
}

interface EggSelectorProps {
  eggs: Egg[]
  selectedEggId: number | null
  onSelectEgg: (id: number) => void
  loading: boolean
}

export function EggSelector({
  eggs,
  selectedEggId,
  onSelectEgg,
  loading,
}: EggSelectorProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-medium">Select Egg</h2>
      <p className="text-sm text-muted-foreground">
        Choose the specific software configuration
      </p>
      <div className="w-full overflow-hidden border rounded-lg">
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <div className="divide-y bg-primary-foreground">
            {eggs.map((egg) => (
              <div
                key={egg.attributes.id}
                className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                  selectedEggId === egg.attributes.id
                    ? 'bg-muted/50'
                    : 'bg-primary-foreground'
                }`}
                onClick={() => onSelectEgg(egg.attributes.id)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-shrink-0 pt-1">
                    {selectedEggId === egg.attributes.id ? (
                      <CheckSquare className="h-5 w-5 text-primary" />
                    ) : (
                      <Square className="h-5 w-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{egg.attributes.name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {egg.attributes.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
