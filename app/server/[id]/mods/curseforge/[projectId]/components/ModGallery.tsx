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
            src={screenshot.thumbnailUrl}
            alt={screenshot.title || 'Screenshot'}
            className="w-full h-full object-cover rounded-lg cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => window.open(screenshot.url, '_blank')}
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
