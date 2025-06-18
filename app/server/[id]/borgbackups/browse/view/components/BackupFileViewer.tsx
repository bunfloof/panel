'use client'

import React, { useEffect, useRef, useState } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, lineNumbers } from '@codemirror/view'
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

interface Props {
  content: string
  fileName: string
  filePath: string
}

// Create a custom read-only theme
const readOnlyTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#fafafa',
  },
  '.cm-content': {
    color: '#333',
    padding: '16px',
  },
  '.cm-cursor': {
    display: 'none', // Hide cursor in read-only mode
  },
  '.cm-focused': {
    outline: 'none',
  },
  '.cm-gutters': {
    backgroundColor: '#f0f0f0',
    color: '#6c6c6c',
    border: 'none',
  },
  '.cm-scroller': {
    overflow: 'auto',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'rgba(180, 215, 255, 0.5)',
  },
  '.cm-line': {
    lineHeight: '1.6',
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
const findModeByFilename = (filename: string): string => {
  const extension = filename.split('.').pop()?.toLowerCase()
  if (!extension) return 'text/plain'

  // Map common extensions to language modes
  const extensionMap: Record<string, string> = {
    // JavaScript/TypeScript
    js: 'text/javascript',
    jsx: 'text/javascript',
    ts: 'application/typescript',
    tsx: 'application/typescript',
    json: 'application/json',

    // HTML/CSS
    html: 'text/html',
    htm: 'text/html',
    css: 'text/css',
    scss: 'text/x-scss',
    sass: 'text/x-sass',

    // PHP
    php: 'text/x-php',

    // Python
    py: 'text/x-python',

    // SQL
    sql: 'text/x-sql',

    // YAML
    yml: 'text/x-yaml',
    yaml: 'text/x-yaml',

    // Markdown
    md: 'text/x-markdown',

    // C/C++
    c: 'text/x-csrc',
    cpp: 'text/x-c++src',
    cc: 'text/x-c++src',
    cxx: 'text/x-c++src',
    h: 'text/x-csrc',
    hpp: 'text/x-c++src',

    // XML
    xml: 'application/xml',

    // Rust
    rs: 'text/x-rustsrc',

    // Config files
    conf: 'text/plain',
    cfg: 'text/plain',
    ini: 'text/plain',

    // Log files
    log: 'text/plain',

    // Text files
    txt: 'text/plain',
  }

  return extensionMap[extension] || 'text/plain'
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
    default:
      return []
  }
}

export default function BackupFileViewer({
  content,
  fileName,
  filePath,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<EditorView>()

  // Determine language mode from filename
  const mode = findModeByFilename(fileName)

  // Initialize the read-only editor
  useEffect(() => {
    if (!editorRef.current) return

    const extensions = [
      lineNumbers(),
      syntaxHighlighting(customHighlightStyle),
      bracketMatching(),
      readOnlyTheme,
      getLanguageExtension(mode),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true), // Make editor read-only
    ]

    const view = new EditorView({
      state: EditorState.create({
        doc: content,
        extensions,
      }),
      parent: editorRef.current,
    })

    setEditor(view)

    return () => {
      view.destroy()
    }
  }, [content, mode])

  // Handle empty or very large files
  if (!content) {
    return (
      <div className="flex items-center justify-center h-96 text-muted-foreground bg-muted/20">
        <div className="text-center">
          <p className="text-lg mb-2">Empty File</p>
          <p className="text-sm">This file appears to be empty.</p>
        </div>
      </div>
    )
  }

  // Show warning for very large files
  const isLargeFile = content.length > 1024 * 1024 // 1MB

  return (
    <div className="h-full">
      {isLargeFile && (
        <div className="bg-amber-50 border border-amber-200 p-3 mb-4 rounded-md">
          <p className="text-amber-800 text-sm">
            ⚠️ This file is quite large ({Math.round(content.length / 1024)}KB).
            Performance may be affected.
          </p>
        </div>
      )}
      <div
        style={{
          height: isLargeFile ? 'calc(60vh - 60px)' : '60vh',
          minHeight: '400px',
          border: '1px solid #d1d5db',
          borderRadius: '0.375rem',
          overflow: 'hidden',
        }}
      >
        <div
          ref={editorRef}
          style={{
            height: '100%',
            fontSize: '14px',
            lineHeight: '1.6',
          }}
        />
      </div>
    </div>
  )
}
