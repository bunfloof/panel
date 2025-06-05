import { Calendar, Hash } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import React from 'react'

interface ModData {
  id: number
  dateCreated?: string
  dateModified?: string
  categories?: Array<{ id: number; name: string }>
}

interface AboutProjectCardProps {
  mod: ModData
  gameVersions: string[]
  modLoaders: string[]
}

export default function AboutProjectCard({
  mod,
  gameVersions,
  modLoaders,
}: AboutProjectCardProps) {
  if (!mod) return null
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>About Project</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Calendar className="h-4 w-4" />
            <span>
              Created:{' '}
              {mod.dateCreated
                ? new Date(mod.dateCreated).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '-'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Calendar className="h-4 w-4" />
            <span>
              Updated:{' '}
              {mod.dateModified
                ? new Date(mod.dateModified).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '-'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Hash className="h-4 w-4" />
            <span>Project ID: {mod.id}</span>
          </div>
        </div>
        {gameVersions.length > 0 && (
          <div>
            <h4 className="font-medium mb-2">Game Versions</h4>
            <div className="flex flex-wrap gap-1">
              {gameVersions.map((version) => (
                <Badge key={version} variant="outline" className="text-xs">
                  {version}
                </Badge>
              ))}
            </div>
          </div>
        )}
        {modLoaders.length > 0 && (
          <div>
            <h4 className="font-medium mb-2">Mod Loaders</h4>
            <div className="flex flex-wrap gap-1">
              {modLoaders.map((loader) => (
                <Badge key={loader} variant="outline" className="text-xs">
                  {loader}
                </Badge>
              ))}
            </div>
          </div>
        )}
        <div>
          <h4 className="font-medium mb-2">Categories</h4>
          <div className="flex flex-wrap gap-1">
            {mod.categories?.map((category: { id: number; name: string }) => (
              <Badge key={category.id} variant="outline" className="text-xs">
                {category.name}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
