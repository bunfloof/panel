'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Gamepad2, Loader2, ServerCrash } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import createAllocation from '@/api/v1/allocations/createAllocation'
import installGeyser from '@/api/v1/application/installGeyser'
import updateStartupCommand from '@/api/v1/application/updateStartupCommand'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore, type PowerAction } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import MiniConsole from '../components/MiniConsole'

// Emitted as soon as the Geyser installer boots, e.g.
// "Starting GeyserMC installer". Once we see this for the current start, the
// installer has read the geyser command, so it's safe to restore the egg's
// default startup command for the next boot.
const INSTALL_STARTED_REGEX = /Starting GeyserMC installer/i

// The standard Bedrock Edition port. When a server has a dedicated IP we
// offer to allocate this so Bedrock players can connect without typing a port.
const BEDROCK_PORT = 19132

const SERVER_SOFTWARE_OPTIONS = [
  { value: 'paper', label: 'Paper' },
  { value: 'fabric', label: 'Fabric' },
  { value: 'neoforge', label: 'NeoForge' },
  { value: 'bungeecord', label: 'BungeeCord' },
  { value: 'velocity', label: 'Velocity' },
  { value: 'viaproxy', label: 'ViaProxy' },
]

export default function GeyserInstallPage() {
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
  const [serverSoftware, setServerSoftware] = useState('')
  const [selectedPort, setSelectedPort] = useState('')
  const [floodgate, setFloodgate] = useState(true)
  const serverId = server?.uuid as string | undefined

  const allocations = useMemo(() => server?.allocations ?? [], [
    server?.allocations,
  ])

  // Primary (default) allocation — what we default the Bedrock port to when
  // the server doesn't have a dedicated IP.
  const primaryAllocation = useMemo(() => {
    if (!allocations.length) return null
    return allocations.find((a) => a.is_default) ?? allocations[0]
  }, [allocations])

  // A dedicated IP is signalled by owning port 25565 or 19132. When present,
  // the user can allocate any port on that IP — so we can hand Bedrock the
  // standard 19132 port.
  const dedicatedAllocation = useMemo(
    () => allocations.find((a) => a.port === 25565 || a.port === BEDROCK_PORT),
    [allocations]
  )
  const hasDedicatedIp = !!dedicatedAllocation
  const existingBedrockAllocation = useMemo(
    () => allocations.find((a) => a.port === BEDROCK_PORT),
    [allocations]
  )

  // Port options shown in the dropdown: every existing allocation, plus a
  // virtual "allocate 19132" entry when the server has a dedicated IP but
  // hasn't claimed 19132 yet.
  const portOptions = useMemo(() => {
    const opts = allocations.map((a) => ({
      value: String(a.port),
      label: `${a.ip}:${a.port}${a.is_default ? ' (primary)' : ''}`,
    }))
    if (hasDedicatedIp && !existingBedrockAllocation && dedicatedAllocation) {
      opts.push({
        value: String(BEDROCK_PORT),
        label: `${dedicatedAllocation.ip}:${BEDROCK_PORT} (allocate — recommended for Bedrock)`,
      })
    }
    return opts
  }, [
    allocations,
    hasDedicatedIp,
    existingBedrockAllocation,
    dedicatedAllocation,
  ])

  // Default the Bedrock port: 19132 when the server has a dedicated IP,
  // otherwise the main server port. Don't override a manual choice.
  useEffect(() => {
    if (selectedPort) return
    if (hasDedicatedIp) {
      setSelectedPort(String(BEDROCK_PORT))
    } else if (primaryAllocation) {
      setSelectedPort(String(primaryAllocation.port))
    }
  }, [hasDedicatedIp, primaryAllocation, selectedPort])

  const { mutate: refetchStartup } = getServerStartup(serverId as string)

  // If the user picked the virtual 19132 option on a dedicated IP, claim that
  // allocation before installing so Bedrock traffic actually routes to it.
  const ensurePortAllocated = useCallback(async () => {
    if (selectedPort !== String(BEDROCK_PORT)) return
    if (existingBedrockAllocation) return
    if (!dedicatedAllocation || !user?.token || !server) return
    const created = await createAllocation({
      token: user.token,
      serverUuid: server.uuid,
      ip: dedicatedAllocation.ip,
      port: BEDROCK_PORT,
    })
    // Reflect the new port in the store optimistically. We deliberately avoid
    // fetchServer() here: it flips the global `loading` flag, which unmounts
    // this page (the layout only renders children while !loading) — flashing
    // the page and wiping our form/in-flight install state mid-Start.
    const store = useServerStore.getState()
    const current = store.server
    if (current) {
      store.setServer({
        ...current,
        allocations: [
          ...(current.allocations ?? []),
          {
            id: created.id,
            ip: created.ip,
            ip_alias: created.alias ?? null,
            port: created.port,
            notes: created.notes ?? null,
            is_default: created.isDefault ?? false,
          },
        ],
      })
    }
  }, [
    selectedPort,
    existingBedrockAllocation,
    dedicatedAllocation,
    user?.token,
    server,
  ])

  // Patch the startup command to the Geyser installer — the backend expands
  // this into a one-shot job that downloads Geyser (and Floodgate, if
  // requested), writes a minimal config, then restores the default command.
  const patchToGeyser = useCallback(async () => {
    if (!user?.token || !server?.internalId) {
      throw new Error('Admin token unavailable; reload the page.')
    }
    await installGeyser(user.token, {
      server_id: server.internalId as number,
      server_software: serverSoftware,
      port: Number(selectedPort),
      floodgate: floodgate ? 'yes' : 'no',
    })
    refetchStartup()
  }, [
    user?.token,
    server?.internalId,
    serverSoftware,
    selectedPort,
    floodgate,
    refetchStartup,
  ])

  // Restore the egg's default startup command so future restarts boot the
  // user's actual server (not the Geyser installer).
  const patchToDefault = useCallback(async () => {
    if (!user?.token || !server?.internalId) return
    await updateStartupCommand(user.token, {
      server_id: server.internalId as number,
      startup_command: 'default',
    })
    refetchStartup()
  }, [user?.token, server?.internalId, refetchStartup])

  // Auto-revert: when the user clicks Start, we snapshot the current
  // consoleLines length and watch ONLY for new installer lines that arrive
  // after that point, so a stale line cached from a previous run can't make us
  // patch to "default" before the daemon picks up the new geyser command.
  const awaitingInstallSinceRef = useRef<number | null>(null)
  useEffect(() => {
    const since = awaitingInstallSinceRef.current
    if (since === null) return
    if (!user?.token || !server?.internalId) return

    const newLines = consoleLines.slice(since)
    if (!newLines.some((l) => INSTALL_STARTED_REGEX.test(l))) return

    // Disarm immediately so we don't fire twice on the next consoleLines
    // mutation while the patch is in-flight.
    awaitingInstallSinceRef.current = null

    patchToDefault().catch((err) => {
      console.warn('[geyser] failed to auto-revert startup command:', err)
    })
  }, [consoleLines, user?.token, server?.internalId, patchToDefault])

  const triggerPowerAction = useCallback(
    async (action: PowerAction) => {
      setPendingAction(action)
      try {
        if (action === 'start') {
          await ensurePortAllocated()
          await patchToGeyser()
          // Snapshot the current line count so the auto-revert effect only
          // matches installer lines that arrive after this click.
          awaitingInstallSinceRef.current =
            useConsoleStore.getState().consoleLines.length
        } else {
          // stop / kill — revert immediately so the next boot is clean.
          awaitingInstallSinceRef.current = null
          await patchToDefault()
        }
        sendPowerAction(action)
      } catch (err: any) {
        toast.error(err?.message || 'Failed to start the Geyser installer')
        console.error('[geyser] power action failed:', err)
      } finally {
        setTimeout(() => setPendingAction(null), 600)
      }
    },
    [ensurePortAllocated, patchToGeyser, patchToDefault, sendPowerAction]
  )

  const killable = status === 'stopping'
  const disablePower = !isConnected || !!isNodeUnderMaintenance
  const isConfigured = serverSoftware !== '' && selectedPort !== ''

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
          <Gamepad2 className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">
            Install GeyserMC for Crossplay Between Bedrock and Java Edition
          </h1>
        </div>
        <p className="text-muted-foreground text-sm">
          Install GeyserMC (and optionally Floodgate) so Bedrock Edition players
          can join your Java Edition server. Geyser bridges the two editions,
          and Floodgate lets Bedrock players join without a paid Java account.
        </p>
      </div>

      {!user?.token && (
        <Alert variant="destructive" className="mb-5">
          <ServerCrash className="h-4 w-4" />
          <AlertTitle>Admin token unavailable</AlertTitle>
          <AlertDescription>
            We couldn&apos;t fetch the API token required to change your startup
            command. Try refreshing the page.
          </AlertDescription>
        </Alert>
      )}

      {allocations.length === 0 && (
        <Alert variant="destructive" className="mb-5">
          <ServerCrash className="h-4 w-4" />
          <AlertTitle>No allocations</AlertTitle>
          <AlertDescription>
            This server has no allocations, so there&apos;s no port to bind
            Geyser to. Add one in the Network tab first.
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border bg-card px-5 py-6 space-y-5 mb-5">
        <div>
          <h2 className="text-lg font-medium leading-tight">
            1. Configure your installation
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Tell us what your server runs on and which port Bedrock players
            should connect to. You won&apos;t be able to start the install until
            every field is filled in.
          </p>
        </div>

        <div className="space-y-2 max-w-md">
          <Label htmlFor="geyser-software">Server software</Label>
          <Select value={serverSoftware} onValueChange={setServerSoftware}>
            <SelectTrigger id="geyser-software" className="w-full">
              <SelectValue placeholder="Select your server software" />
            </SelectTrigger>
            <SelectContent>
              {SERVER_SOFTWARE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2 max-w-md">
          <Label htmlFor="geyser-port">Bedrock port</Label>
          <Select
            value={selectedPort}
            onValueChange={setSelectedPort}
            disabled={portOptions.length === 0}
          >
            <SelectTrigger id="geyser-port" className="w-full">
              <SelectValue placeholder="Select a port" />
            </SelectTrigger>
            <SelectContent>
              {portOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-start gap-3">
          <Checkbox
            id="geyser-floodgate"
            checked={floodgate}
            onCheckedChange={(checked) => setFloodgate(checked === true)}
            className="mt-0.5"
          />
          <div className="space-y-1">
            <Label htmlFor="geyser-floodgate" className="cursor-pointer">
              Install Floodgate
            </Label>
            <p className="text-xs text-muted-foreground">
              Lets Bedrock Edition players join without logging in to a paid Java
              Edition account. Recommended.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-lg border bg-card px-5 py-6 space-y-3">
        <h2 className="text-lg font-medium leading-tight">
          2. Start the installation
        </h2>
        <p className="text-sm text-muted-foreground">
          Click <strong>Start</strong> to boot your server into install mode.
          Geyser will download into this server. You can track progress in the
          console below. If your server is running, please stop it first.
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            disabled={
              disablePower ||
              status !== 'offline' ||
              pendingAction !== null ||
              !isConfigured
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
