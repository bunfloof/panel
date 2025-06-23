import React, { useEffect, useRef, useState } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import {
  syntaxHighlighting,
  bracketMatching,
  HighlightStyle,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { javascript } from '@codemirror/lang-javascript'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { php } from '@codemirror/lang-php'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { yaml } from '@codemirror/lang-yaml'
import { markdown } from '@codemirror/lang-markdown'
import { cpp } from '@codemirror/lang-cpp'
import { xml } from '@codemirror/lang-xml'
import { rust } from '@codemirror/lang-rust'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import modes from './modes'

export interface Props {
  style?: React.CSSProperties
  initialContent?: string
  mode: string
  filename?: string
  onModeChanged: (mode: string) => void
  fetchContent: (callback: () => Promise<string>) => void
  onContentSaved: () => void
}

// Create a custom light theme with better contrast
const customTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#ffffff',
  },
  '.cm-content': {
    color: '#333',
  },
  '.cm-cursor': {
    borderLeftColor: '#000',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(233, 237, 244, 0.5)',
  },
  '.cm-gutters': {
    backgroundColor: '#f5f5f5',
    color: '#6c6c6c',
    border: 'none',
  },
  '.cm-activeLineGutter': {
    backgroundColor: '#e4e4e4',
  },
  '.cm-scroller': {
    overflow: 'auto',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'rgba(180, 215, 255, 0.5)',
  },
})

// Create custom syntax highlighting
const customHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#5a00cc' },
  { tag: tags.comment, color: '#6a737d', fontStyle: 'italic' },
  { tag: tags.string, color: '#0a7a34' },
  { tag: tags.function(tags.variableName), color: '#6f42c1' },
  { tag: tags.definition(tags.propertyName), color: '#e36209' },
  { tag: tags.number, color: '#005cc5' },
  { tag: tags.operator, color: '#d73a49' },
  { tag: tags.null, color: '#005cc5' },
  { tag: tags.bool, color: '#005cc5' },
  { tag: tags.className, color: '#6f42c1' },
  { tag: tags.heading, color: '#24292e', fontWeight: 'bold' },
  { tag: tags.link, color: '#0366d6' },
])

/**
 * Find a language mode based on filename
 */
const findModeByFilename = (filename: string): string | undefined => {
  const extension = filename.split('.').pop()?.toLowerCase()
  if (!extension) return 'text/plain'

  // First check for exact file matches
  for (const mode of modes) {
    if (mode.file && mode.file.test(filename)) {
      return mode.mime
    }
  }

  // Then check for extension matches
  for (const mode of modes) {
    if (mode.ext && mode.ext.includes(extension)) {
      return mode.mime
    }
  }

  return 'text/plain'
}

/**
 * Get the language extension for a given MIME type
 */
const getLanguageExtension = (mode: string) => {
  switch (mode) {
    case 'text/javascript':
    case 'application/javascript':
    case 'application/typescript':
    case 'application/json':
      return javascript()
    case 'text/html':
      return html()
    case 'text/css':
    case 'text/x-scss':
    case 'text/x-sass':
      return css()
    case 'text/x-php':
    case 'application/x-httpd-php':
    case 'application/x-httpd-php-open':
      return php()
    case 'text/x-python':
      return python()
    case 'text/x-sql':
    case 'text/x-mysql':
    case 'text/x-mariadb':
    case 'text/x-pgsql':
    case 'text/x-sqlite':
    case 'text/x-cassandra':
      return sql()
    case 'text/x-yaml':
    case 'text/yaml':
      return yaml()
    case 'text/x-markdown':
    case 'text/x-gfm':
      return markdown()
    case 'text/x-c++src':
    case 'text/x-csrc':
    case 'text/x-csharp':
      return cpp()
    case 'application/xml':
    case 'text/xml':
      return xml()
    case 'text/x-rustsrc':
      return rust()
    // Fallback for legacy modes
    default:
      return []
  }
}

export default function CodeMirrorEditor({
  style,
  initialContent,
  filename,
  mode,
  fetchContent,
  onContentSaved,
  onModeChanged,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<EditorView>()
  const [content, setContent] = useState(initialContent || '')

  // Update content when initialContent changes
  useEffect(() => {
    setContent(initialContent || '')
  }, [initialContent])

  // Detect file type from filename when component mounts or filename changes
  useEffect(() => {
    if (filename) {
      const detectedMode = findModeByFilename(filename)
      if (detectedMode) {
        onModeChanged(detectedMode)
      }
    }
  }, [filename, onModeChanged])

  // Initialize the editor once with minimal static configuration
  useEffect(() => {
    if (!editorRef.current) return

    // Apply some basic styles to the container
    editorRef.current.style.height = '100%'
    editorRef.current.style.overflow = 'auto'

    // Create static extensions that don't change
    const staticExtensions = [
      lineNumbers(),
      history(),
      syntaxHighlighting(customHighlightStyle),
      bracketMatching(),
      closeBrackets(),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap]),
      customTheme,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          setContent(update.state.doc.toString())
        }
      }),
      EditorView.lineWrapping,
    ]

    const view = new EditorView({
      state: EditorState.create({
        doc: content,
        extensions: staticExtensions,
      }),
      parent: editorRef.current,
    })

    setEditor(view)

    return () => {
      view.destroy()
    }
  }, [content]) // Only depend on initial content

  // Update editor content when content state changes (but only if different)
  useEffect(() => {
    if (!editor) return

    const currentContent = editor.state.doc.toString()
    if (currentContent !== content) {
      editor.dispatch({
        changes: {
          from: 0,
          to: editor.state.doc.length,
          insert: content,
        },
      })
    }
  }, [content, editor])

  // Update editor extensions when mode or callbacks change
  useEffect(() => {
    if (!editor) return

    const currentContent = editor.state.doc.toString()

    // Create full extensions including dynamic ones
    const extensions = [
      lineNumbers(),
      history(),
      syntaxHighlighting(customHighlightStyle),
      bracketMatching(),
      closeBrackets(),
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...historyKeymap,
        {
          key: 'Mod-s',
          run: () => {
            onContentSaved()
            return true
          },
        },
      ]),
      customTheme,
      getLanguageExtension(mode),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          setContent(update.state.doc.toString())
        }
      }),
      EditorView.lineWrapping,
    ]

    const newState = EditorState.create({
      doc: currentContent, // Preserve current editor content
      extensions,
    })

    editor.setState(newState)
  }, [editor, mode, onContentSaved])

  // Setup content fetching
  useEffect(() => {
    if (!editor) {
      fetchContent(() =>
        Promise.reject(new Error('no editor session has been configured'))
      )
      return
    }

    fetchContent(() => Promise.resolve(editor.state.doc.toString()))
  }, [editor, fetchContent])

  // Simple container with just one div to hold the editor
  return (
    <div
      style={{
        height: '60vh',
        minHeight: '300px',
        border: '1px solid #d1d5db',
        borderRadius: '0.375rem',
        overflow: 'hidden',
        ...style,
      }}
    >
      <div
        ref={editorRef}
        style={{
          height: '100%',
          fontSize: '14px',
          lineHeight: '1.5',
        }}
      />
    </div>
  )
}
