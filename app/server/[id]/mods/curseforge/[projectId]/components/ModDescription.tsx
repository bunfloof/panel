import { Loader2 } from 'lucide-react'

interface ModDescriptionProps {
  description?: string
  isLoading: boolean
  error?: any
}

// Process description HTML to fix linkout URLs and make content mobile-responsive
const processDescriptionHtml = (html: string): string => {
  let processedHtml = html

  // Fix linkout URLs (handle double-encoded URLs)
  processedHtml = processedHtml.replace(
    /href="\/linkout\?remoteUrl=([^"]+)"/g,
    (match, encodedUrl) => {
      try {
        // Decode twice to handle double-encoded URLs
        let decodedUrl = decodeURIComponent(encodedUrl)
        // If still encoded, decode again
        if (decodedUrl.includes('%')) {
          decodedUrl = decodeURIComponent(decodedUrl)
        }
        return `href="${decodedUrl}" target="_blank" rel="noopener noreferrer"`
      } catch (error) {
        return match
      }
    }
  )

  // Make iframes (YouTube videos) responsive
  processedHtml = processedHtml.replace(
    /<iframe([^>]*?)><\/iframe>/g,
    (match, attributes) => {
      return `<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%; margin: 1rem 0;">
        <iframe${attributes} style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0;"></iframe>
      </div>`
    }
  )

  return processedHtml
}

export default function ModDescription({
  description,
  isLoading,
  error,
}: ModDescriptionProps) {
  return (
    <div className="prose prose-slate max-w-none">
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading description...
        </div>
      ) : error ? (
        <p className="text-muted-foreground">Failed to load description.</p>
      ) : (
        <div
          dangerouslySetInnerHTML={{
            __html: processDescriptionHtml(
              description || 'No description available.'
            ),
          }}
        />
      )}
    </div>
  )
}
