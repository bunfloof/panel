'use client'

import React, { useEffect, useRef, useState } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, type KeyBinding } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import {
  syntaxHighlighting,
  bracketMatching,
  HighlightStyle,
} from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { useTheme } from 'next-themes'

interface Props {
  content: string
  onChange: (content: string) => void
  height?: string
}

// Create a custom light theme
const lightTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: '#ffffff',
  },
  '.cm-content': {
    color: '#333',
    fontFamily: 'ui-monospace, monospace',
    fontSize: '13px',
    padding: '12px',
  },
  '.cm-cursor': {
    borderLeftColor: '#000',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(233, 237, 244, 0.5)',
  },
  '.cm-scroller': {
    overflow: 'auto',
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
      fontFamily: 'ui-monospace, monospace',
      fontSize: '13px',
      padding: '12px',
    },
    '.cm-cursor': {
      borderLeftColor: '#fff',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    '.cm-scroller': {
      overflow: 'auto',
    },
  },
  { dark: true }
)

// Light syntax highlighting for shell scripts
const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#5a00cc' },
  { tag: tags.comment, color: '#6a737d', fontStyle: 'italic' },
  { tag: tags.string, color: '#0a7a34' },
  { tag: tags.function(tags.variableName), color: '#6f42c1' },
  { tag: tags.number, color: '#005cc5' },
  { tag: tags.operator, color: '#d73a49' },
])

// Dark syntax highlighting for shell scripts
const darkHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#c586c0' },
  { tag: tags.comment, color: '#6a9955', fontStyle: 'italic' },
  { tag: tags.string, color: '#ce9178' },
  { tag: tags.function(tags.variableName), color: '#dcdcaa' },
  { tag: tags.number, color: '#b5cea8' },
  { tag: tags.operator, color: '#d4d4d4' },
])

export default function MiniCodeEditor({ content, onChange, height = '300px' }: Props) {
  const editorRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<EditorView>()
  const { theme, resolvedTheme } = useTheme()
  const isDark =
    resolvedTheme === 'dark' || theme === 'dark' || theme === 'springracks'
  const onChangeRef = useRef(onChange)

  // Keep onChange ref updated
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  // Initialize the editor
  useEffect(() => {
    if (!editorRef.current) return

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChangeRef.current(update.state.doc.toString())
      }
    })

    const extensions = [
      history(),
      syntaxHighlighting(isDark ? darkHighlightStyle : lightHighlightStyle),
      bracketMatching(),
      closeBrackets(),
      keymap.of([
        ...(closeBracketsKeymap as KeyBinding[]),
        ...(defaultKeymap as KeyBinding[]),
        ...(historyKeymap as KeyBinding[]),
      ]),
      isDark ? darkTheme : lightTheme,
      EditorView.lineWrapping,
      updateListener,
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
  }, [isDark]) // Re-initialize when theme changes

  // Update content when it changes externally (but not from user typing)
  useEffect(() => {
    if (!editor) return
    const currentContent = editor.state.doc.toString()
    if (currentContent !== content && content !== '') {
      editor.dispatch({
        changes: {
          from: 0,
          to: editor.state.doc.length,
          insert: content,
        },
      })
    }
  }, [content, editor])

  return (
    <div
      className="border border-border rounded-lg overflow-hidden"
      style={{ height }}
    >
      <div
        ref={editorRef}
        className={isDark ? 'bg-[#1e1e1e]' : 'bg-white'}
        style={{
          height: '100%',
          overflow: 'auto',
        }}
      />
    </div>
  )
}
