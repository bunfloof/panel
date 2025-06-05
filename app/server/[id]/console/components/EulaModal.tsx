'use client'

import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { SocketEvent, SocketRequest } from '@/stores/websocketStore'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import saveFileContents from '@/api/server/files/saveFileContents'
import { getFileContents } from '@/api/server/files'
import { toast } from 'sonner'

export default function EulaModal() {
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { server, status } = useServerStore()
  const { connected, addListener, removeListener, sendRequest } =
    useWebSocketStore()
  const uuid = server?.uuid as string

  useEffect(() => {
    if (!connected || !uuid || status === 'running') return

    const listener = (line: string | string[]) => {
      // Handle both single lines and arrays of lines
      const lines = Array.isArray(line) ? line : [line]

      for (const logLine of lines) {
        if (!logLine || typeof logLine !== 'string') continue

        // Check for EULA message (case insensitive)
        if (
          logLine
            .toLowerCase()
            .includes('you need to agree to the eula in order to run') ||
          logLine.toLowerCase().includes('you need to agree to the eula')
        ) {
          console.log('[DEBUG] EULA message detected:', logLine)
          setVisible(true)
          break
        }
      }
    }

    console.log('[DEBUG] Setting up EULA modal console listener')
    addListener(SocketEvent.CONSOLE_OUTPUT, listener)

    return () => {
      console.log('[DEBUG] Cleaning up EULA modal console listener')
      removeListener(SocketEvent.CONSOLE_OUTPUT, listener)
    }
  }, [connected, uuid, status, addListener, removeListener])

  const onAcceptEULA = async () => {
    if (!uuid) return

    setLoading(true)
    setError(null)

    try {
      let eulaContent = ''

      // Try to read the existing eula.txt file
      try {
        eulaContent = await getFileContents(uuid, 'eula.txt')
        console.log('[DEBUG] Read existing eula.txt content')
      } catch {
        console.log('[DEBUG] eula.txt file not found, will create new one')
        // If file doesn't exist, create default content
        eulaContent = `#By changing the setting below to TRUE you are indicating your agreement to our EULA (https://aka.ms/MinecraftEULA).
#${new Date().toUTCString()}
eula=false`
      }

      // Replace eula=false with eula=true, or add eula=true if not present
      let updatedContent = eulaContent
      if (eulaContent.includes('eula=false')) {
        updatedContent = eulaContent.replace(/eula=false/g, 'eula=true')
        console.log('[DEBUG] Replaced eula=false with eula=true')
      } else if (!eulaContent.includes('eula=true')) {
        // If no eula line exists, add it
        updatedContent = eulaContent + '\neula=true'
        console.log('[DEBUG] Added eula=true to existing content')
      } else {
        console.log('[DEBUG] EULA already set to true')
      }

      // Save the updated content
      await saveFileContents(uuid, 'eula.txt', updatedContent)

      // If server is offline, restart it
      if (status === 'offline') {
        console.log(
          '[DEBUG] Server is offline, sending restart command after EULA acceptance'
        )
        sendRequest(SocketRequest.SET_STATE, ['restart'])
      }

      toast.success('EULA accepted successfully!', {
        description: 'The server will now start.',
      })

      setVisible(false)
    } catch (error: unknown) {
      console.error('[DEBUG] Failed to accept EULA:', error)
      setError(
        error instanceof Error
          ? error.message
          : 'Failed to accept EULA. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Clear errors when modal visibility changes
  useEffect(() => {
    if (!visible) {
      setError(null)
    }
  }, [visible])

  return (
    <Dialog open={visible} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-xl">Accept Minecraft® EULA</DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            By pressing “I Accept” below you are indicating your agreement to
            the{' '}
            <a
              target="_blank"
              rel="noreferrer noopener"
              href="https://aka.ms/MinecraftEULA"
              className="text-primary underline hover:text-primary/80 transition-colors"
            >
              Minecraft® EULA
            </a>
            .
          </p>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => setVisible(false)}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
          <Button
            onClick={onAcceptEULA}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <Spinner className="mr-2" size="sm" />
                Accepting...
              </>
            ) : (
              'I Accept'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
