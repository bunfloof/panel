'use client'

import { useEffect, useState, useRef } from 'react'
import { useParams, useSearchParams, useRouter } from 'next/navigation'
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

// Editor component
import { Editor } from '@monaco-editor/react'

// Define code modes/languages
const modes = [
  { name: 'Plain Text', mime: 'text/plain' },
  { name: 'PHP', mime: 'application/x-php' },
  { name: 'HTML', mime: 'text/html' },
  { name: 'JavaScript', mime: 'application/javascript' },
  { name: 'TypeScript', mime: 'application/typescript' },
  { name: 'CSS', mime: 'text/css' },
  { name: 'YAML', mime: 'application/x-yaml' },
  { name: 'JSON', mime: 'application/json' },
  { name: 'Markdown', mime: 'text/markdown' },
  { name: 'Shell Script', mime: 'application/x-sh' },
  { name: 'XML', mime: 'application/xml' },
  { name: 'SQL', mime: 'application/x-sql' },
  { name: 'Python', mime: 'text/x-python' },
  { name: 'Java', mime: 'text/x-java' },
  { name: 'C/C++', mime: 'text/x-c++src' },
]

// Map MIME types to Monaco editor language IDs
const mimeToMonaco: Record<string, string> = {
  'text/plain': 'plaintext',
  'application/x-php': 'php',
  'text/html': 'html',
  'application/javascript': 'javascript',
  'application/typescript': 'typescript',
  'text/css': 'css',
  'application/x-yaml': 'yaml',
  'application/json': 'json',
  'text/markdown': 'markdown',
  'application/x-sh': 'shell',
  'application/xml': 'xml',
  'application/x-sql': 'sql',
  'text/x-python': 'python',
  'text/x-java': 'java',
  'text/x-c++src': 'cpp',
}

export default function FileEditPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const router = useRouter()
  const serverId = params.id

  // Determine if we're editing or creating a new file
  const isNewFile = !searchParams.get('dir')
  const filePath = searchParams.get('dir') || '/'

  const [error, setError] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [mode, setMode] = useState('text/plain')
  const [showSaveAsModal, setShowSaveAsModal] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [loading, setLoading] = useState(!isNewFile)
  const [isSaving, setIsSaving] = useState(false)

  // This matches Pterodactyl's implementation of getting the editor content
  const editorContentRef = useRef<(() => Promise<string>) | null>(null)

  const { setDirectory } = useFilesStore()

  // Load file content directly when editing
  useEffect(() => {
    if (isNewFile) return

    setLoading(true)
    setError(null)

    const path = filePath
    setDirectory(dirname(path))

    getFileContents(serverId, path)
      .then((fileContent) => {
        setContent(fileContent)

        // Try to detect the file type based on extension
        const extension = path.split('.').pop()?.toLowerCase()
        if (extension) {
          const modeMap: Record<string, string> = {
            php: 'application/x-php',
            html: 'text/html',
            js: 'application/javascript',
            ts: 'application/typescript',
            css: 'text/css',
            yml: 'application/x-yaml',
            yaml: 'application/x-yaml',
            json: 'application/json',
            md: 'text/markdown',
            sh: 'application/x-sh',
            bash: 'application/x-sh',
            xml: 'application/xml',
            sql: 'application/x-sql',
            py: 'text/x-python',
            java: 'text/x-java',
            cpp: 'text/x-c++src',
            c: 'text/x-c++src',
            h: 'text/x-c++src',
          }

          if (modeMap[extension]) {
            setMode(modeMap[extension])
          }
        }
      })
      .catch((error) => {
        console.error('Failed to load file:', error)
        setError(httpErrorToHuman(error))
      })
      .finally(() => setLoading(false))
  }, [isNewFile, filePath, serverId, setDirectory])

  // Save file using the original Pterodactyl implementation pattern
  const save = async (name?: string) => {
    if (!editorContentRef.current) {
      return
    }

    setIsSaving(true)
    setError(null)
    setSaveSuccess(false)

    try {
      // Get the current content from the editor
      const currentContent = await editorContentRef.current()

      // Use the path from parameters or create a new one
      const saveFilePath = name || searchParams.get('dir') || '/'

      // Save the file content
      await saveFileContents(serverId, saveFilePath, currentContent)

      if (name) {
        // If we saved with a new name, redirect to edit that file
        router.push(
          `/server/${serverId}/files/edit?dir=${encodePathSegments(name)}`
        )
      }

      // Show success notification
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (error) {
      console.error('Failed to save file:', error)
      setError(httpErrorToHuman(error))
    } finally {
      setIsSaving(false)
    }
  }

  // Handle editor initialization
  const handleEditorDidMount = (editor: any) => {
    // Store a function to get the editor content
    editorContentRef.current = async () => {
      return editor.getValue()
    }

    // Add keyboard shortcuts
    editor.addCommand(
      // Ctrl+S to save
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
      () => {
        if (isNewFile) {
          setShowSaveAsModal(true)
        } else {
          save()
        }
      }
    )
  }

  // Handle content changes
  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      setContent(value)
    }
  }

  return (
    <div className="container mx-auto py-6">
      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {saveSuccess && (
            <Alert
              variant="success"
              className="mb-4 bg-green-50 border-green-500"
            >
              <AlertDescription className="text-green-700">
                File saved successfully!
              </AlertDescription>
            </Alert>
          )}

          <div className="mb-4">
            <FileManagerBreadcrumbs withinFileEditor isNewFile={isNewFile} />
          </div>

          {filePath && filePath.endsWith('.pteroignore') && (
            <div className="mb-4 p-4 border-l-4 border-blue-500 bg-blue-50 rounded">
              <p className="text-sm text-gray-700">
                You're editing a{' '}
                <code className="bg-gray-100 px-1 py-0.5 rounded">
                  .pteroignore
                </code>{' '}
                file. Any files or directories listed in here will be excluded
                from backups. Wildcards are supported by using an asterisk (
                <code className="bg-gray-100 px-1 py-0.5 rounded">*</code>). You
                can negate a prior rule by prepending an exclamation point (
                <code className="bg-gray-100 px-1 py-0.5 rounded">!</code>).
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
          <div className="relative border rounded-md h-[60vh]">
            {(loading || isSaving) && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                <Spinner size="lg" />
              </div>
            )}

            <Editor
              height="100%"
              language={mimeToMonaco[mode] || 'plaintext'}
              value={content}
              onChange={handleEditorChange}
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: 'on',
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 2,
              }}
            />
          </div>

          <div className="flex justify-end space-x-3 mt-4">
            <div className="flex-1 sm:flex-initial">
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger className="bg-gray-100 w-full sm:w-[180px]">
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
    </div>
  )
}
