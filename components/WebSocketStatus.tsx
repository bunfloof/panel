// components/WebSocketStatus.tsx
'use client'

import { useWebSocketStore } from '@/stores/websocketStore'
import { motion, AnimatePresence } from 'framer-motion'

export default function WebSocketStatus() {
  const { connected, error } = useWebSocketStore()

  // Match Pterodactyl's behavior: show banner immediately when there's an error
  // The error is set to 'connecting' during reconnection attempts, or a specific
  // error message after max attempts are exhausted
  // Clear the error banner as soon as we're connected

  // Match Pterodactyl: show when error exists and not connected
  // Original uses: error ? <banner> : null
  const showBanner = !connected && error

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.15 }}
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
                  We&apos;re having some trouble connecting to your server,
                  please wait...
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
