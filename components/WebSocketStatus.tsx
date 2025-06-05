// components/WebSocketStatus.tsx
'use client'

import { useEffect, useState, useRef } from 'react'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useServerStore } from '@/stores/serverStore'
import { motion, AnimatePresence } from 'framer-motion'

export default function WebSocketStatus() {
  const { connected, error: wsError } = useWebSocketStore()
  const { server } = useServerStore()
  const [error, setError] = useState<'connecting' | string>('')
  const [visible, setVisible] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Update error state based on connection state and any websocket errors
  useEffect(() => {
    if (connected) {
      // Clear errors when connected
      setError('')
      setVisible(false)
      // Clear any pending timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
    } else if (wsError) {
      // Set the error message if there's a WebSocket error
      setError(wsError)
      setVisible(true)
    } else if (server && !connected) {
      // Set to connecting state if we have a server but no connection
      // But wait 2 seconds before showing to avoid showing on page refresh
      setError('connecting')
      timeoutRef.current = setTimeout(() => {
        setVisible(true)
      }, 5000)
    } else {
      // Default case - no errors to show
      setError('')
      setVisible(false)
      // Clear any pending timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
    }

    // Cleanup timeout on unmount or dependency change
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
    }
  }, [connected, wsError, server])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-red-500 py-2 overflow-hidden"
        >
          <div className="container mx-auto px-4 flex items-center justify-center">
            {error === 'connecting' ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-3 h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <p className="text-sm text-red-100">
                  We’re having some trouble connecting to your server, please
                  wait...
                </p>
              </>
            ) : (
              <p className="text-sm text-white">{error}</p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
