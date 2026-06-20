'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Package, ServerCrash } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import loadDirectory from '@/api/server/files/loadDirectory'
import getServerStartup from '@/api/server/startup/getServerStartup'
import importCurseforgeModpack from '@/api/v1/application/importCurseforgeModpack'
import updateStartupCommand from '@/api/v1/application/updateStartupCommand'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore, type PowerAction } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import MiniConsole from '../components/MiniConsole'

// Emitted as soon as the cfpc importer boots, e.g. "Starting CurseForge
// profile-code downloader". Once we see this for the current start, the
// importer has read the cfpc command, so it's safe to restore the default
// startup command for the next boot. Match "Starting" to revert ASAP.
const IMPORT_STARTED_REGEX = /Starting CurseForge profile-code downloader/i

export default function CurseforgeImportPage() {
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const isConnected = useServerStore((s) => s.isConnected)
  const status = useServerStore((s) => s.status)
  const isNodeUnderMaintenance = useServerStore(
    (s) => s.server?.isNodeUnderMaintenance
  )
  const consoleLines = useConsoleStore((s) => s.consoleLines)
  const { sendPowerAction } = useWebSocketStore()
  const [pendingAction, setPendingAction] = useState<PowerAction | null>(null)
  const [profileCode, setProfileCode] = useState('')
  const [hasExistingMods, setHasExistingMods] = useState(false)
  const serverId = server?.uuid as string | undefined

  // Detect whether the server already has a mods directory containing at least
  // one .jar file. If so, we warn the user — importing a modpack on top of
  // existing mods can cause conflicts/duplicates.
  useEffect(() => {
    let cancelled = false
    const detectExistingMods = async () => {
      if (!serverId) return
      try {
        const rootFiles = await loadDirectory(serverId, '/')
        const modsFolder = rootFiles.find(
          (f) => !f.isFile && f.name.toLowerCase() === 'mods'
        )
        if (!modsFolder) {
          if (!cancelled) setHasExistingMods(false)
          return
        }
        const modsFiles = await loadDirectory(serverId, '/mods')
        const hasJar = modsFiles.some(
          (f) => f.isFile && f.name.toLowerCase().endsWith('.jar')
        )
        if (!cancelled) setHasExistingMods(hasJar)
      } catch (err) {
        console.warn('[cfpc] failed to detect existing mods:', err)
        if (!cancelled) setHasExistingMods(false)
      }
    }
    detectExistingMods()
    return () => {
      cancelled = true
    }
  }, [serverId])

  const { mutate: refetchStartup } = getServerStartup(serverId as string)

  // Patch the startup command to the Curseforge profile-code importer — the
  // backend expands this into a one-shot job that pulls the modpack matching
  // the supplied profile code, then restores the egg's default command.
  const patchToCfpc = useCallback(async () => {
    if (!user?.token || !server?.internalId) {
      throw new Error('Admin token unavailable; reload the page.')
    }
    await importCurseforgeModpack(user.token, {
      server_id: server.internalId as number,
      profile_code: profileCode.trim(),
    })
    refetchStartup()
  }, [user?.token, server?.internalId, profileCode, refetchStartup])

  // Restore the egg's default startup command so future restarts boot the
  // user's actual server (not the cfpc importer).
  const patchToDefault = useCallback(async () => {
    if (!user?.token || !server?.internalId) return
    await updateStartupCommand(user.token, {
      server_id: server.internalId as number,
      startup_command: 'default',
    })
    refetchStartup()
  }, [user?.token, server?.internalId, refetchStartup])

  // Auto-revert: when the user clicks Start, we snapshot the current
  // consoleLines length and watch ONLY for new importer lines that arrive
  // after that point, so a stale "downloaded" line cached from a previous run
  // can't make us patch to "default" before the daemon picks up the new cfpc
  // command for this start.
  const awaitingImportSinceRef = useRef<number | null>(null)
  useEffect(() => {
    const since = awaitingImportSinceRef.current
    if (since === null) return
    if (!user?.token || !server?.internalId) return

    const newLines = consoleLines.slice(since)
    if (!newLines.some((l) => IMPORT_STARTED_REGEX.test(l))) return

    // Disarm immediately so we don't fire twice on the next consoleLines
    // mutation while the patch is in-flight.
    awaitingImportSinceRef.current = null

    patchToDefault().catch((err) => {
      console.warn('[cfpc] failed to auto-revert startup command:', err)
    })
  }, [consoleLines, user?.token, server?.internalId, patchToDefault])

  const triggerPowerAction = useCallback(
    async (action: PowerAction) => {
      setPendingAction(action)
      try {
        if (action === 'start') {
          await patchToCfpc()
          // Snapshot the current line count so the auto-revert effect only
          // matches importer lines that arrive after this click.
          awaitingImportSinceRef.current =
            useConsoleStore.getState().consoleLines.length
        } else {
          // stop / kill — revert immediately so the next boot is clean.
          awaitingImportSinceRef.current = null
          await patchToDefault()
        }
        sendPowerAction(action)
      } catch (err: any) {
        toast.error(err?.message || 'Failed to start the modpack import')
        console.error('[cfpc] power action failed:', err)
      } finally {
        setTimeout(() => setPendingAction(null), 600)
      }
    },
    [patchToCfpc, patchToDefault, sendPowerAction]
  )

  const killable = status === 'stopping'
  const disablePower = !isConnected || !!isNodeUnderMaintenance
  const hasProfileCode = profileCode.trim().length > 0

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
          <Package className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">
            Import Curseforge Modpack From Profile Code
          </h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Import a Curseforge modpack onto this server using a profile code.
          This will download all mods from the profile to the server's mods
          directory.
        </p>
      </div>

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

      {hasExistingMods && (
        <Alert className="mb-5 border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20">
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            This server already have mods in its mods
            directory. Consider deleting the mods directory before starting the
            import.
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border bg-card px-5 py-6 space-y-3 mb-5">
        <h2 className="text-lg font-medium leading-tight">
          1. Enter your Curseforge profile code
        </h2>
        <p className="text-sm text-muted-foreground">
          Paste the profile code for the modpack you want to import. You
          won&apos;t be able to start the import until you enter a code.
        </p>
        <div className="space-y-2 max-w-md">
          <Label htmlFor="cfpc-profile-code">Profile code</Label>
          <Input
            id="cfpc-profile-code"
            value={profileCode}
            onChange={(e) => setProfileCode(e.target.value)}
            placeholder="e.g. Ta2wZFsP"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="rounded-lg border bg-card px-5 py-6 space-y-3">
        <h2 className="text-lg font-medium leading-tight">
          2. Start the import
        </h2>
        <p className="text-sm text-muted-foreground">
          Click <strong>Start</strong> to boot your server into import mode. The
          modpack will begin downloading into this server. You can track
          progress in the console below. If your server is running, please stop
          it first.
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            disabled={
              disablePower ||
              status !== 'offline' ||
              pendingAction !== null ||
              !hasProfileCode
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
    </div>
  )
}
