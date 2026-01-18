'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useFilesStore, encodePathSegments } from '@/stores/filesStore'
import { getFileContents } from '@/api/server/files'
import saveFileContents from '@/api/server/files/saveFileContents'
import { httpErrorToHuman } from '@/api/http'
import { Spinner } from '@/components/ui/spinner'
import FileManagerBreadcrumbs from '../components/FileManagerBreadcrumbs'
import FileNameModal from '../components/FileNameModal'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { dirname } from 'path'
import CodeMirrorEditor from '../components/CodeMirrorEditor'
import { toast } from 'sonner'
import modes from '../components/modes'
import { useServerStore } from '@/stores/serverStore'

export default function FileEditPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { server } = useServerStore()
  const serverId = server?.uuid as string

  // Determine if we're editing or creating a new file
  // Use the explicit 'new' param to determine mode, not the absence of 'dir'
  const isNewFile = searchParams?.get('new') === 'true'
  const filePath = searchParams?.get('dir') || '/'

  const [error, setError] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [mode, setMode] = useState('text/plain')
  const [showSaveAsModal, setShowSaveAsModal] = useState(false)
  const [loading, setLoading] = useState(!isNewFile)
  const [isSaving, setIsSaving] = useState(false)

  // This matches Pterodactyl's implementation of getting the editor content
  const editorContentRef = useRef<(() => Promise<string>) | null>(null)

  const { setDirectory } = useFilesStore()

  // Set directory for both new and existing files
  useEffect(() => {
    if (isNewFile) {
      // For new files, use the directory from the URL param (preserves current directory)
      setDirectory(filePath)
    } else {
      // For existing files, set directory to the file's directory
      const path = filePath
      setDirectory(dirname(path))
    }
  }, [isNewFile, filePath, setDirectory])

  // Load file content directly when editing
  useEffect(() => {
    if (isNewFile) return

    setLoading(true)
    setError(null)

    const path = filePath

    getFileContents(serverId, path)
      .then((fileContent) => {
        setContent(fileContent)
      })
      .catch((error) => {
        console.error('Failed to load file:', error)
        setError(httpErrorToHuman(error))
        toast.error('Failed to load file', {
          description: httpErrorToHuman(error),
        })
      })
      .finally(() => setLoading(false))
  }, [isNewFile, filePath, serverId])

  // Save file using the original Pterodactyl implementation pattern
  const save = useCallback(
    async (name?: string) => {
      if (!editorContentRef.current) {
        return
      }

      setIsSaving(true)
      setError(null)

      try {
        // Get the current content from the editor
        const currentContent = await editorContentRef.current()

        // Use the path from parameters or create a new one
        const saveFilePath = name || searchParams?.get('dir') || '/'

        // Save the file content
        await saveFileContents(serverId, saveFilePath, currentContent)

        // Update the content state with the saved content
        setContent(currentContent)

        if (name) {
          // If we saved with a new name, redirect to edit that file
          router.push(
            `/server/${serverId}/files/edit?dir=${encodePathSegments(name)}`
          )
        }

        // Show success notification using toast instead of alert
        toast.success('File saved successfully!', {
          duration: 3000,
        })
      } catch (error) {
        console.error('Failed to save file:', error)
        setError(httpErrorToHuman(error))
        toast.error('Failed to save file', {
          description: httpErrorToHuman(error),
        })
      } finally {
        setIsSaving(false)
      }
    },
    [serverId, searchParams, router]
  )

  // Memoize the content saved callback to prevent unnecessary editor re-renders
  const handleContentSaved = useCallback(() => {
    if (isNewFile) {
      setShowSaveAsModal(true)
    } else {
      save()
    }
  }, [isNewFile, save])

  return (
    <div className="container mx-auto">
      <div className="p-6">
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="mb-4">
          <FileManagerBreadcrumbs withinFileEditor isNewFile={isNewFile} />
        </div>

        {filePath && filePath.endsWith('.pteroignore') && (
          <div className="mb-4 p-4 border-l-4 border-blue-500 bg-blue-500/10 dark:bg-blue-500/20 rounded">
            <p className="text-sm text-foreground">
              You’re editing a{' '}
              <code className="bg-muted px-1 py-0.5 rounded">.pteroignore</code>{' '}
              file. Any files or directories listed in here will be excluded
              from backups. Wildcards are supported by using an asterisk (
              <code className="bg-muted px-1 py-0.5 rounded">*</code>). You can
              negate a prior rule by prepending an exclamation point (
              <code className="bg-muted px-1 py-0.5 rounded">!</code>).
            </p>
          </div>
        )}

        {/* Save As modal */}
        <FileNameModal
          open={showSaveAsModal}
          onOpenChange={setShowSaveAsModal}
          onFileNamed={save}
        />

        {/* Editor */}
        <div className="relative border rounded-md h-[70vh]">
          <div
            className={`absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-md transition-opacity duration-300 ${
              loading || isSaving
                ? 'opacity-100'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <Spinner size="lg" />
          </div>

          <CodeMirrorEditor
            mode={mode}
            filename={filePath}
            initialContent={content}
            onModeChanged={setMode}
            fetchContent={(value) => {
              editorContentRef.current = value
            }}
            onContentSaved={handleContentSaved}
          />
        </div>

        <div className="flex justify-end space-x-3 mt-4">
          <div className="flex-1 sm:flex-initial">
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger className="bg-muted w-full sm:w-[180px]">
                <SelectValue placeholder="Select mode" />
              </SelectTrigger>
              <SelectContent>
                {modes.map((mode) => (
                  <SelectItem
                    key={`${mode.name}_${mode.mime}`}
                    value={mode.mime}
                  >
                    {mode.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isNewFile ? (
            <Button onClick={() => setShowSaveAsModal(true)}>
              Create File
            </Button>
          ) : (
            <Button onClick={() => save()} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
