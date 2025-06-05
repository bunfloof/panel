/* eslint-disable @next/next/no-img-element */
import type { ModScreenshot } from '@/api/v1/curseforge'

interface ModGalleryProps {
  screenshots: ModScreenshot[]
}

export default function ModGallery({ screenshots }: ModGalleryProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {screenshots.map((screenshot) => (
        <div key={screenshot.id} className="aspect-video">
          <img
            src={
              screenshot.thumbnailUrl ||
              screenshot.url ||
              '/images/screenshot-placeholder.png'
            }
            alt={screenshot.title || 'Screenshot'}
            className="w-full h-full object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity bg-muted"
            onClick={() => window.open(screenshot.url, '_blank')}
            onError={(e) => {
              // Hide broken image and show placeholder
              const target = e.target as HTMLImageElement
              target.style.display = 'none'
              target.parentElement!.innerHTML = `
                <div class="w-full h-full bg-muted rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity">
                  <span class="text-muted-foreground text-sm">Image unavailable</span>
                </div>
              `
            }}
          />
        </div>
      ))}
      {screenshots.length === 0 && (
        <div className="col-span-full text-center py-12 text-muted-foreground">
          No screenshots available.
        </div>
      )}
    </div>
  )
}
