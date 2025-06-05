import React from 'react'
import { Loader2 } from 'lucide-react'

interface FileChangelogProps {
  changelog?: string
  isLoading: boolean
  error?: unknown
}

// Process changelog HTML to fix linkout URLs (same as description processing)
const processChangelogHtml = (html: string): string => {
  return html.replace(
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
      } catch {
        return match
      }
    }
  )
}

export default function FileChangelog({
  changelog,
  isLoading,
  error,
}: FileChangelogProps) {
  if (isLoading) {
    return (
      <div className="border rounded-lg p-8 bg-card">
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-muted-foreground">Loading changelog...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="border rounded-lg p-8 bg-card">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">Changelog Unavailable</h3>
          <p className="text-muted-foreground">
            Unable to load the changelog for this file.
          </p>
        </div>
      </div>
    )
  }

  if (!changelog || changelog.trim() === '') {
    return (
      <div className="border rounded-lg p-8 bg-card">
        <div className="text-center">
          <h3 className="text-lg font-semibold mb-2">No Changelog</h3>
          <p className="text-muted-foreground">
            No changelog information is available for this file.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="border rounded-lg bg-card">
      <div className="p-6 border-b">
        <h3 className="text-lg font-semibold">Changelog</h3>
      </div>
      <div className="p-6">
        <div
          className="prose prose-slate max-w-none prose-headings:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-li:text-foreground prose-a:text-primary hover:prose-a:text-primary/80"
          dangerouslySetInnerHTML={{
            __html: processChangelogHtml(changelog),
          }}
        />
      </div>
    </div>
  )
}
