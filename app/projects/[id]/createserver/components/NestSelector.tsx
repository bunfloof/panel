'use client'

import { Square, CheckSquare } from 'lucide-react'

type Nest = {
  attributes: {
    id: number
    name: string
    description: string
  }
}

interface NestSelectorProps {
  nests: Nest[]
  selectedNestId: number | null
  onSelectNest: (id: number) => void
}

export function NestSelector({
  nests,
  selectedNestId,
  onSelectNest,
}: NestSelectorProps) {
  return (
    <div className="space-y-2">
      <h2 className="text-xl font-medium">Select Nest</h2>
      <p className="text-sm text-muted-foreground">
        Choose the type of software to run
      </p>
      <div className="w-full overflow-hidden border rounded-lg">
        <div className="divide-y">
          {nests.map((nest) => (
            <div
              key={nest.attributes.id}
              className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                selectedNestId === nest.attributes.id
                  ? 'bg-muted/50'
                  : 'bg-primary-foreground'
              }`}
              onClick={() => onSelectNest(nest.attributes.id)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-shrink-0 pt-1">
                  {selectedNestId === nest.attributes.id ? (
                    <CheckSquare className="h-5 w-5 text-primary" />
                  ) : (
                    <Square className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">{nest.attributes.name}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {nest.attributes.description}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
