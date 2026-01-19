'use client'

import React, { useEffect, useRef, useState } from 'react'
import { EditorState } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  type KeyBinding,
} from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import {
  search,
  searchKeymap,
  highlightSelectionMatches,
  openSearchPanel,
} from '@codemirror/search'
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
import { useTheme } from 'next-themes'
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
const lightTheme = EditorView.theme({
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
    paddingLeft: '8px',
    paddingRight: '4px',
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
  '.cm-panels': {
    backgroundColor: '#f5f5f5',
    borderBottom: '1px solid #ddd',
  },
  '.cm-panel.cm-search': {
    padding: '8px 12px',
  },
  '.cm-panel.cm-search input': {
    border: '1px solid #ccc',
    borderRadius: '4px',
    padding: '4px 8px',
  },
  '.cm-panel.cm-search button': {
    padding: '4px 8px',
    borderRadius: '4px',
    marginLeft: '4px',
  },
})

// Create a custom dark theme
const darkTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: '#1e1e1e',
    },
    '.cm-content': {
      color: '#d4d4d4',
    },
    '.cm-cursor': {
      borderLeftColor: '#fff',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    '.cm-gutters': {
      backgroundColor: '#252526',
      color: '#858585',
      border: 'none',
      paddingLeft: '8px',
      paddingRight: '6px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#2d2d2d',
    },
    '.cm-scroller': {
      overflow: 'auto',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(100, 150, 255, 0.2)',
    },
    '.cm-selectionBackground': {
      backgroundColor: 'rgba(100, 150, 255, 0.3)',
    },
    '&.cm-focused .cm-selectionBackground': {
      backgroundColor: 'rgba(100, 150, 255, 0.3)',
    },
    '.cm-panels': {
      backgroundColor: '#252526',
      borderBottom: '1px solid #3c3c3c',
    },
    '.cm-panel.cm-search': {
      padding: '8px 12px',
    },
    '.cm-panel.cm-search input': {
      backgroundColor: '#3c3c3c',
      color: '#d4d4d4',
      border: '1px solid #555',
      borderRadius: '4px',
      padding: '4px 8px',
    },
    '.cm-panel.cm-search button': {
      backgroundColor: '#3c3c3c',
      color: '#d4d4d4',
      padding: '4px 8px',
      borderRadius: '4px',
      marginLeft: '4px',
    },
  },
  { dark: true }
)

// Create custom light syntax highlighting
const lightHighlightStyle = HighlightStyle.define([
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

// Create custom dark syntax highlighting
const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#c586c0' },
  { tag: tags.comment, color: '#6a9955', fontStyle: 'italic' },
  { tag: tags.string, color: '#ce9178' },
  { tag: tags.function(tags.variableName), color: '#dcdcaa' },
  { tag: tags.definition(tags.propertyName), color: '#9cdcfe' },
  { tag: tags.number, color: '#b5cea8' },
  { tag: tags.operator, color: '#d4d4d4' },
  { tag: tags.null, color: '#569cd6' },
  { tag: tags.bool, color: '#569cd6' },
  { tag: tags.className, color: '#4ec9b0' },
  { tag: tags.heading, color: '#569cd6', fontWeight: 'bold' },
  { tag: tags.link, color: '#3794ff' },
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
  const { theme, resolvedTheme } = useTheme()
  const isDark =
    resolvedTheme === 'dark' || theme === 'dark' || theme === 'springracks'

  // Detect file type from filename when component mounts or filename changes
  useEffect(() => {
    if (filename) {
      const detectedMode = findModeByFilename(filename)
      if (detectedMode) {
        onModeChanged(detectedMode)
      }
    }
  }, [filename, onModeChanged])

  // Initialize the editor once and only once
  useEffect(() => {
    if (!editorRef.current) return

    // Apply some basic styles to the container
    editorRef.current.style.height = '100%'
    editorRef.current.style.overflow = 'auto'

    // Create minimal static extensions - no dynamic parts here
    const staticExtensions = [
      lineNumbers(),
      history(),
      search({ top: true }),
      highlightSelectionMatches(),
      syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
      bracketMatching(),
      closeBrackets(),
      keymap.of([
        ...(searchKeymap as KeyBinding[]),
        ...(closeBracketsKeymap as KeyBinding[]),
        ...(defaultKeymap as KeyBinding[]),
        ...(historyKeymap as KeyBinding[]),
      ]),
      isDark ? darkTheme : lightTheme,
      EditorView.lineWrapping,
      // Explicitly handle Ctrl+F to prevent browser default
      EditorView.domEventHandlers({
        keydown: (event, view) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
            event.preventDefault()
            openSearchPanel(view)
            return true
          }
          return false
        },
      }),
    ]

    const view = new EditorView({
      state: EditorState.create({
        doc: '', // Start empty, will be updated by other effects
        extensions: staticExtensions,
      }),
      parent: editorRef.current,
    })

    setEditor(view)

    return () => {
      view.destroy()
    }
  }, [isDark]) // Re-initialize when theme changes

  // Update editor content when initialContent changes (for file loading)
  useEffect(() => {
    if (!editor || !initialContent) return

    const currentContent = editor.state.doc.toString()
    if (currentContent !== initialContent) {
      editor.dispatch({
        changes: {
          from: 0,
          to: editor.state.doc.length,
          insert: initialContent,
        },
      })
    }
  }, [initialContent, editor])

  // Update editor extensions when mode or callbacks change
  useEffect(() => {
    if (!editor) return

    // Get current content to preserve it
    const currentContent = editor.state.doc.toString()

    // Create updated extensions with new mode and callbacks
    const extensions = [
      lineNumbers(),
      history(),
      search({ top: true }),
      highlightSelectionMatches(),
      syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
      bracketMatching(),
      closeBrackets(),
      keymap.of([
        ...(searchKeymap as KeyBinding[]),
        ...(closeBracketsKeymap as KeyBinding[]),
        ...(defaultKeymap as KeyBinding[]),
        ...(historyKeymap as KeyBinding[]),
        {
          key: 'Mod-s',
          run: () => {
            onContentSaved()
            return true
          },
        },
      ]),
      isDark ? darkTheme : lightTheme,
      getLanguageExtension(mode),
      EditorView.lineWrapping,
      // Explicitly handle Ctrl+F to prevent browser default
      EditorView.domEventHandlers({
        keydown: (event, view) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
            event.preventDefault()
            openSearchPanel(view)
            return true
          }
          return false
        },
      }),
    ]

    // Update state with new extensions but preserve content
    const newState = EditorState.create({
      doc: currentContent,
      extensions,
    })

    editor.setState(newState)
  }, [editor, mode, onContentSaved, isDark])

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
      className="border border-border rounded-md"
      style={{
        height: '70vh',
        minHeight: '300px',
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
