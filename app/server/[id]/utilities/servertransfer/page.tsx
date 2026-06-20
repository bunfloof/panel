'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Copy,
  Download,
  Loader2,
  ServerCrash,
} from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import loadDirectory from '@/api/server/files/loadDirectory'
import getServerStartup from '@/api/server/startup/getServerStartup'
import updateStartupCommand from '@/api/v1/application/updateStartupCommand'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore, type PowerAction } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import MiniConsole from '../components/MiniConsole'

const AGENT_BASE_URL = 'https://fur1.foxomy.com/rustapps/transfur/editjar'

const LISTENING_REGEX = /\[transfur\] listening on/i

export default function ServerTransferPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const consoleLines = useConsoleStore((s) => s.consoleLines)
  const isConnected = useServerStore((s) => s.isConnected)
  const status = useServerStore((s) => s.status)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )
  const { sendPowerAction } = useWebSocketStore()
  const [pendingAction, setPendingAction] = useState<PowerAction | null>(null)
  const [hasExistingFiles, setHasExistingFiles] = useState(false)
  const serverId = server?.uuid as string | undefined

  const { mutate: refetchStartup } = getServerStartup(serverId as string)

  // Detect whether the destination server already has files. Transfers
  // overwrite same-named files, so leftover files from a previous server can
  // linger and cause confusion — warn if there are 3+ root entries. We ignore
  // 1-2 entries since those are usually harmless files that ship with the egg.
  useEffect(() => {
    let cancelled = false
    const detectExistingFiles = async () => {
      if (!serverId) return
      try {
        const rootFiles = await loadDirectory(serverId, '/')
        if (!cancelled) setHasExistingFiles(rootFiles.length >= 3)
      } catch (err) {
        console.warn('[transfer] failed to detect existing files:', err)
        if (!cancelled) setHasExistingFiles(false)
      }
    }
    detectExistingFiles()
    return () => {
      cancelled = true
    }
  }, [serverId])

  // Primary (default) allocation — the destination address the agent on
  // the source host will dial into.
  const primaryAllocation = useMemo(() => {
    if (!server?.allocations?.length) return null
    return server.allocations.find((a) => a.is_default) ?? server.allocations[0]
  }, [server?.allocations])

  const host = primaryAllocation?.ip ?? ''
  const port = primaryAllocation?.port

  const agentDownloadUrl = useMemo(() => {
    if (!host || !port) return null
    const url = new URL(AGENT_BASE_URL)
    url.searchParams.set('host', host)
    url.searchParams.set('port', String(port))
    return url.toString()
  }, [host, port])

  // Patch the startup command to "transfur" — the backend expands this
  // alias to a self-downloading listener that binds {{SERVER_PORT}}.
  const patchToTransfur = useCallback(async () => {
    if (!user?.token || !server?.internalId) {
      throw new Error('Admin token unavailable; reload the page.')
    }
    await updateStartupCommand(user.token, {
      server_id: server.internalId as number,
      startup_command: 'transfur',
    })
    refetchStartup()
  }, [user?.token, server?.internalId, refetchStartup])

  // Restore the egg's default startup command so future restarts boot the
  // user's actual server (not the transfer agent).
  const patchToDefault = useCallback(async () => {
    if (!user?.token || !server?.internalId) return
    await updateStartupCommand(user.token, {
      server_id: server.internalId as number,
      startup_command: 'default',
    })
    refetchStartup()
  }, [user?.token, server?.internalId, refetchStartup])

  // Auto-revert: when the user clicks Start, we snapshot the current
  // consoleLines length and watch ONLY for new listener lines that arrive
  // after that point. This avoids two bugs:
  //   1. The previous boolean-based detection only fired once per page
  //      session (a stable `true` doesn't re-trigger useEffect).
  //   2. Firing as soon as ANY "[transfur] listening on" exists in the
  //      buffer would race the daemon — if an old listener line was still
  //      cached from a previous run, we'd patch to "default" before the
  //      daemon picked up the new "transfur" command for this start.
  const awaitingListenerSinceRef = useRef<number | null>(null)
  useEffect(() => {
    const since = awaitingListenerSinceRef.current
    if (since === null) return
    if (!user?.token || !server?.internalId) return

    const newLines = consoleLines.slice(since)
    if (!newLines.some((l) => LISTENING_REGEX.test(l))) return

    // Disarm immediately so we don't fire twice on the next consoleLines
    // mutation while the patch is in-flight.
    awaitingListenerSinceRef.current = null

    patchToDefault().catch((err) => {
      console.warn('[transfer] failed to auto-revert startup command:', err)
    })
  }, [consoleLines, user?.token, server?.internalId, patchToDefault])

  // Every power action on this page re-patches the startup command — to
  // `transfur` on Start (so the daemon boots into listener mode), and to
  // `default` on Stop / Kill (so the next start anywhere boots the
  // user's actual server, not the transfer agent again).
  const beforePowerAction = useCallback(
    async (action: PowerAction) => {
      try {
        if (action === 'start') {
          await patchToTransfur()
          // Snapshot the current line count so the auto-revert effect
          // only matches listener lines that arrive after this click.
          awaitingListenerSinceRef.current =
            useConsoleStore.getState().consoleLines.length
        } else {
          // stop / kill (restart is not exposed on this page)
          awaitingListenerSinceRef.current = null
          await patchToDefault()
        }
      } catch (err: any) {
        toast.error(err?.message || 'Failed to update startup command')
        throw err
      }
    },
    [patchToTransfur, patchToDefault]
  )

  const triggerPowerAction = useCallback(
    async (action: PowerAction) => {
      setPendingAction(action)
      try {
        await beforePowerAction(action)
        sendPowerAction(action)
      } catch (err) {
        console.error('[transfer] power action failed:', err)
      } finally {
        setTimeout(() => setPendingAction(null), 600)
      }
    },
    [beforePowerAction, sendPowerAction]
  )

  const killable = status === 'stopping'
  const disablePower = !isConnected || !!isNodeUnderMaintenance

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast.success(`${label} copied`)
  }

  if (!server) {
    return (
      <div className="container mx-auto p-4">
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <Link
          href={`/server/${server.id}/utilities`}
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Utilities
        </Link>
      </div>

      <div className="mb-5">
        <div className="flex items-center gap-2 mb-2">
          <ArrowRightLeft className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">
            Transfer Your Server From Another Host To Here
          </h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Transfer all of your files from an external host to this server. This program is safe and will not delete any of your files on either server, but it will overwrite any existing files with the same name on your server here.
        </p>
      </div>

      {!primaryAllocation && (
        <Alert variant="destructive">
          <ServerCrash className="h-4 w-4" />
          <AlertTitle>No primary allocation</AlertTitle>
          <AlertDescription>
            This server has no primary allocation, which is required to receive
            incoming transfers. Add one in the Network tab first.
          </AlertDescription>
        </Alert>
      )}

      {!user?.token && (
        <Alert variant="destructive">
          <ServerCrash className="h-4 w-4" />
          <AlertTitle>Admin token unavailable</AlertTitle>
          <AlertDescription>
            We couldn&apos;t fetch the API token required to change your startup
            command. Try refreshing the page.
          </AlertDescription>
        </Alert>
      )}

      {hasExistingFiles && (
        <Alert className="mb-5 border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20">
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            This server already have files in it. Consider deleting everything in the "Files" tab before starting the transfer.
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border bg-card px-5 py-6 space-y-3 mb-5">
        <h2 className="text-lg font-medium leading-tight">
          1. Start the transfer listener
        </h2>
        <p className="text-sm text-muted-foreground">
          Click <strong>Start</strong> to boot your server into transfer mode.
          If your server is running, please stop your server first.
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            disabled={
              disablePower || status !== 'offline' || pendingAction !== null
            }
            onClick={() => triggerPowerAction('start')}
          >
            {pendingAction === 'start' ? (
              <Spinner size="sm" className="mr-2" />
            ) : null}
            Start
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={
              disablePower || status === 'offline' || pendingAction !== null
            }
            onClick={() => triggerPowerAction(killable ? 'kill' : 'stop')}
          >
            {pendingAction === 'stop' || pendingAction === 'kill' ? (
              <Spinner size="sm" className="mr-2" />
            ) : null}
            {killable ? 'Kill' : 'Stop'}
          </Button>
        </div>
        <MiniConsole height={360} />
      </div>

      <div className="rounded-lg border bg-card px-5 py-6 space-y-3">
        <h2 className="text-lg font-medium leading-tight">
          2. Upload this <code>server.jar</code> to your old host and start it
        </h2>
        <p className="text-sm text-muted-foreground">
          Download this <code>server.jar</code> and upload your old host. When
          you start your old server with this server jar, your files will begin
          transferring into this server here. You can track progress in the
          console.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild disabled={!agentDownloadUrl} size="sm">
            <a
              href={agentDownloadUrl ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              download
            >
              <Download className="h-4 w-4 mr-2" />
              Download server.jar
            </a>
          </Button>
        </div>
      </div>
    </div>
  )
}
