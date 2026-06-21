'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Check, Loader2, ServerCrash } from 'lucide-react'

import { Spinner } from '@/components/ui/spinner'
import getServerStartup from '@/api/server/startup/getServerStartup'
import createAllocation from '@/api/v1/allocations/createAllocation'
import installGeyser from '@/api/v1/application/installGeyser'
import updateStartupCommand from '@/api/v1/application/updateStartupCommand'
import { useConsoleStore } from '@/stores/consoleStore'
import { useServerStore, type PowerAction } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { getBuildByHash, getFileHash } from '@/api/v1/mcjars'
import getServerAllocations from '@/api/server/network/getServerAllocations'
import type { Allocation } from '@/api/server/getServer'
import MiniConsole from '../components/MiniConsole'
import {
  commitUrl,
  fetchLatestBuild,
  formatBuildDate,
  pullUrl,
  type GeyserProject,
  type LatestBuildInfo,
} from './lib/geyserApi'

// Emitted as soon as the Geyser installer boots, e.g.
// "Starting GeyserMC installer". Once we see this for the current start, the
// installer has read the geyser command, so it's safe to restore the egg's
// default startup command for the next boot.
const INSTALL_STARTED_REGEX = /Starting GeyserMC installer/i

// The standard Bedrock Edition port. When a server has a dedicated IP we
// offer to allocate this so Bedrock players can connect without typing a port.
const BEDROCK_PORT = 19132

// GitHub mark — lucide's brand icon is deprecated, so we inline it.
function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.02-2.06-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.34-5.47-5.95 0-1.31.47-2.39 1.24-3.23-.13-.31-.54-1.53.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.25 2.87.12 3.18.77.84 1.24 1.92 1.24 3.23 0 4.62-2.81 5.64-5.49 5.94.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.29 0 .32.21.7.82.58A12 12 0 0 0 24 12.5C24 5.87 18.63.5 12 .5z" />
    </svg>
  )
}

// Discord mark — not available in the loaded FontAwesome (brands aren't
// included) nor lucide, so we inline it.
function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
    </svg>
  )
}

// Platform options the panel supports, presented as the website's download
// buttons. Labels/logos mirror geysermc.org/download; `value` is what the
// backend installer expects.
const SERVER_SOFTWARE_OPTIONS = [
  {
    value: 'paper',
    label: 'Spigot/Paper',
    logo: '/app/images/geyser/paper.png',
    jar: 'Geyser-Spigot.jar',
  },
  {
    value: 'fabric',
    label: 'Fabric',
    logo: '/app/images/geyser/fabric.png',
    jar: 'Geyser-Fabric.jar',
  },
  {
    value: 'neoforge',
    label: 'NeoForge',
    logo: '/app/images/geyser/neoforge.png',
    jar: 'Geyser-NeoForge.jar',
  },
  {
    value: 'bungeecord',
    label: 'BungeeCord',
    logo: '/app/images/geyser/bungeecord.svg',
    jar: 'Geyser-BungeeCord.jar',
  },
  {
    value: 'velocity',
    label: 'Velocity',
    logo: '/app/images/geyser/velocity.png',
    jar: 'Geyser-Velocity.jar',
  },
  {
    value: 'viaproxy',
    label: 'ViaProxy',
    logo: '/app/images/geyser/viaproxy.png',
    jar: 'Geyser-ViaProxy.jar',
  },
]

// Maps an MCJars server type (returned by getBuildByHash) to the Geyser
// platform we install. Paper/Bukkit-family forks all use the Spigot jar;
// Fabric/Quilt use Fabric, etc. Types with no Geyser build (vanilla, plain
// Forge, limbo/proxy-less, Sponge) are intentionally absent — we only
// auto-select when we're confident.
const MCJARS_TYPE_TO_SOFTWARE: Record<string, string> = {
  PAPER: 'paper',
  SPIGOT: 'paper',
  PURPUR: 'paper',
  PUFFERFISH: 'paper',
  FOLIA: 'paper',
  LEAVES: 'paper',
  CANVAS: 'paper',
  ASPAPER: 'paper',
  DIVINEMC: 'paper',
  LEAF: 'paper',
  PLUTO: 'paper',
  YOUER: 'paper',
  MOHIST: 'paper',
  ARCLIGHT: 'paper',
  MAGMA: 'paper',
  FABRIC: 'fabric',
  QUILT: 'fabric',
  LEGACY_FABRIC: 'fabric',
  NEOFORGE: 'neoforge',
  BUNGEECORD: 'bungeecord',
  WATERFALL: 'bungeecord',
  VELOCITY: 'velocity',
  VELOCITY_CTD: 'velocity',
  VIAPROXY: 'viaproxy',
}

const PROJECT_BLURB: Record<GeyserProject, string> = {
  geyser:
    'A bridge/proxy allowing you to connect to Minecraft: Java Edition servers with Minecraft: Bedrock Edition.',
  floodgate:
    'Hybrid mode plugin to allow for connecting to an online mode server without a Java Edition account.',
}

// Render a commit summary, linking "(#1234)" PR references like the website.
function renderSummary(project: GeyserProject, summary: string) {
  return summary.split(/(\(#\d+\))/g).map((part, i) => {
    const match = part.match(/^\(#(\d+)\)$/)
    if (!match) return <span key={i}>{part}</span>
    return (
      <a
        key={i}
        href={pullUrl(project, match[1])}
        target="_blank"
        rel="noreferrer"
        className="text-[#25c2a0] hover:underline"
      >
        {part}
      </a>
    )
  })
}

// Fetch the latest build for a project from download.geysermc.org.
function useLatestBuild(project: GeyserProject) {
  const [data, setData] = useState<LatestBuildInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError(null)
    fetchLatestBuild(project, ctrl.signal)
      .then(setData)
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(err.message)
      })
      .finally(() => setLoading(false))
    return () => ctrl.abort()
  }, [project])

  return { data, error, loading }
}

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
  const [activeTab, setActiveTab] = useState<GeyserProject>('geyser')
  // Set once we successfully detect the server's software from its installed
  // JAR (via MCJars). Null means we couldn't detect / didn't auto-select.
  const [autoDetected, setAutoDetected] = useState<{
    label: string
    rawType: string
  } | null>(null)
  const serverId = server?.uuid as string | undefined

  const { data: buildInfo, loading: buildLoading } = useLatestBuild(activeTab)

  // Fetch allocations live from the network API (not the server store) so a
  // port allocated in the Network tab shows up here without a hard refresh.
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const fetchAllocations = useCallback(async () => {
    if (!server?.uuid) return
    try {
      setAllocations(await getServerAllocations(server.uuid))
    } catch (err) {
      console.warn('[geyser] failed to load allocations:', err)
    }
  }, [server?.uuid])
  useEffect(() => {
    fetchAllocations()
  }, [fetchAllocations])

  // Primary (default) allocation — what we default the Bedrock port to when
  // the server doesn't have a dedicated IP.
  const primaryAllocation = useMemo(() => {
    if (!allocations.length) return null
    return allocations.find((a) => a.isDefault) ?? allocations[0]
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
      label: `${a.ip}:${a.port}${a.isDefault ? ' (primary)' : ''}`,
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

  // The address Bedrock players type in their client — derived from the
  // allocation matching the chosen port (friendly alias preferred), falling
  // back to the dedicated/primary allocation. Powers the Bedrock preview.
  const bedrockAddress = useMemo(() => {
    const match = allocations.find((a) => String(a.port) === selectedPort)
    const a = match ?? dedicatedAllocation ?? primaryAllocation
    return a?.alias || a?.ip || ''
  }, [allocations, selectedPort, dedicatedAllocation, primaryAllocation])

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

  const { data: startupData, mutate: refetchStartup } = getServerStartup(
    serverId as string
  )

  // Auto-detect the server software from the installed JAR, reusing the same
  // MCJars lookup the Overview page does (hash the SERVER_JARFILE, ask MCJars
  // what it is). We only pre-select when the lookup succeeds and maps to a
  // platform we support — if the API is down or the hash is unknown, we stay
  // silent and let the user pick. Runs once; never overrides a manual choice.
  const autoDetectRanRef = useRef(false)
  useEffect(() => {
    if (autoDetectRanRef.current) return
    if (!server?.uuid || !user?.token) return
    const jarVar = startupData?.variables?.find(
      (v) => v.envVariable === 'SERVER_JARFILE'
    )
    const jarFile = (jarVar?.serverValue || jarVar?.defaultValue || '').trim()
    if (!jarFile) return // startup data not ready yet — try again when it is

    const token = user.token
    const uuid = server.uuid
    autoDetectRanRef.current = true
    let cancelled = false
    ;(async () => {
      try {
        const { sha256_hash } = await getFileHash(token, uuid, jarFile)
        const build = await getBuildByHash(sha256_hash)
        const rawType = build?.build?.type
        const mapped = rawType
          ? MCJARS_TYPE_TO_SOFTWARE[rawType.toUpperCase()]
          : undefined
        if (cancelled || !mapped) return
        const opt = SERVER_SOFTWARE_OPTIONS.find((o) => o.value === mapped)
        if (!opt) return
        // Don't clobber a selection the user already made while we waited.
        setServerSoftware((prev) => prev || mapped)
        setAutoDetected({ label: opt.label, rawType })
      } catch (err) {
        // API down or jar not in the MCJars database — skip auto-select.
        console.debug('[geyser] software auto-detect skipped:', err)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [server?.uuid, user?.token, startupData])

  // If the user picked the virtual 19132 option on a dedicated IP, claim that
  // allocation before installing so Bedrock traffic actually routes to it.
  const ensurePortAllocated = useCallback(async () => {
    if (selectedPort !== String(BEDROCK_PORT)) return
    if (existingBedrockAllocation) return
    if (!dedicatedAllocation || !user?.token || !server) return
    await createAllocation({
      token: user.token,
      serverUuid: server.uuid,
      ip: dedicatedAllocation.ip,
      port: BEDROCK_PORT,
    })
    // Refetch the (local) allocation list so the new port is reflected. This
    // hits the network API directly and never touches the global `loading`
    // flag, so the page doesn't flash/unmount mid-Start.
    await fetchAllocations()
  }, [
    selectedPort,
    existingBedrockAllocation,
    dedicatedAllocation,
    user?.token,
    server,
    fetchAllocations,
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
      <div className="flex min-h-[60vh] items-center justify-center bg-[#0E161B]">
        <Loader2 className="h-6 w-6 animate-spin text-[#25c2a0]" />
      </div>
    )
  }

  return (
    <div className="min-h-screen w-full bg-[#0E161B] text-[#E3E3E3]">
      {/* Top nav mimic */}
      <nav className="flex items-center justify-between bg-[#0F1B23] px-6 py-3">
        <div className="flex items-center gap-4">
          <Link
            href={`/server/${server.id}/utilities`}
            className="inline-flex cursor-pointer items-center gap-1 text-md text-[#E3E3E3] transition-colors hover:text-[#25c2a0]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Utilities</span>
          </Link>
          <span className="h-5 w-px bg-white/10" />
          <div className="flex items-center gap-2">
            <img
              src="/app/images/geyser/geyserlogo.png"
              alt="GeyserMC"
              className="h-7 w-7 object-contain"
            />
            <span className="text-md font-semibold text-[#E3E3E3]">
              GeyserMC
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[#E3E3E3]">
          <a
            href="https://wiki.geysermc.org/geyser/"
            target="_blank"
            rel="noreferrer"
            className="hidden cursor-pointer rounded-md px-2.5 py-1.5 text-md transition-colors hover:text-[#25c2a0] sm:inline-block"
          >
            Wiki
          </a>
          <a
            href="https://discord.gg/geysermc"
            target="_blank"
            rel="noreferrer"
            aria-label="Discord"
            className="cursor-pointer rounded-md p-2 transition-colors hover:text-[#25c2a0]"
          >
            <DiscordIcon className="h-[24px] w-[24px]" />
          </a>
          <a
            href="https://github.com/GeyserMC"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
            className="cursor-pointer rounded-md p-2 transition-colors hover:text-[#25c2a0]"
          >
            <GithubIcon className="h-[24px] w-[24px]" />
          </a>
        </div>
      </nav>
      {/* Nav fades into the page rather than using a hard border */}
      <div className="h-10 bg-gradient-to-b from-[#0F1B23] to-[#0E161B]" />

      <div className="mx-auto max-w-[1320px] pb-12 pt-2 px-[1rem]">
        {/* Split banner — contained width, matching geysermc.org */}
        <div className="relative flex h-[190px] w-full items-center overflow-hidden sm:h-[230px] md:h-[280px]">
          <img
            src="/app/images/geyser/split-background.webp"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          {/* Slim dark band, sized to the text and vertically centered. The
                diagonal lives inside the band's right padding, so it can never
                clip the copy — and the band caps at the banner width on mobile,
                letting the subtitle wrap instead of getting eaten. */}
          <div
            className="relative z-4 max-w-full bg-[#0E161B] pr-12"
            style={{
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 36px) 100%, 0 100%)',
            }}
          >
            <div className="py-[25px] pl-[15px] pr-[30px]">
              <h1 className="text-4xl font-bold tracking-tight text-[#E3E3E3] md:text-4xl">
                Download
              </h1>
              <p className="mt-2 max-w-lg text-lg text-[#E3E3E3]/80">
                Download the latest versions of our various projects.
              </p>
            </div>
          </div>
        </div>

        {/* Project tabs — Docusaurus-style: padded items with a rounded
            hover overlay and a 3px bottom border that turns accent when active */}
        <div className="mb-5 flex border-b border-white/10">
          {(['geyser', 'floodgate'] as GeyserProject[]).map((proj) => {
            const active = activeTab === proj
            return (
              <button
                key={proj}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(proj)}
                className={`-mb-px inline-flex cursor-pointer items-center border-b-[3px] px-4 py-4 text-[15px] font-bold capitalize transition-colors hover:bg-[#E3E3E3]/10 ${
                  active
                    ? 'rounded-t-md border-[#25c2a0] text-[#25c2a0]'
                    : 'rounded-md border-transparent text-[#E3E3E3]'
                }`}
              >
                {proj}
              </button>
            )
          })}
        </div>

        <p className="mb-6 text-md text-[#E3E3E3]">
          {PROJECT_BLURB[activeTab]}
        </p>

        {/* Build line */}
        <div className="mb-5 text-xl font-semibold text-[#E3E3E3]">
          {buildLoading || !buildInfo ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading latest build…
            </span>
          ) : (
            <>
              Build #{buildInfo.build.build}
              <span className="mx-2 text-[#E3E3E3]">·</span>
              <span className="text-[#E3E3E3]">
                {formatBuildDate(buildInfo.build.time)}
              </span>
              <span className="ml-2 text-lg font-normal text-[#E3E3E3]/50">
                v{buildInfo.version}
              </span>
            </>
          )}
        </div>

        {activeTab === 'geyser' ? (
          <div className="space-y-6">
            {!user?.token && (
              <GeyserAlert title="Admin token unavailable">
                We couldn&apos;t fetch the API token required to change your
                startup command. Try refreshing the page.
              </GeyserAlert>
            )}
            {allocations.length === 0 && (
              <GeyserAlert title="No allocations">
                This server has no allocations, so there&apos;s no port to bind
                Geyser to. Add one in the Network tab first.
              </GeyserAlert>
            )}

            {/* Row 1: software + recent changes · Row 2: port + preview */}
            <div className="grid items-start gap-8 lg:grid-cols-2">
              <SoftwareStep
                options={SERVER_SOFTWARE_OPTIONS}
                serverSoftware={serverSoftware}
                setServerSoftware={setServerSoftware}
                autoDetected={autoDetected}
              />
              <RecentChanges
                project={activeTab}
                buildInfo={buildInfo}
                buildLoading={buildLoading}
              />
              <PortStep
                portOptions={portOptions}
                selectedPort={selectedPort}
                setSelectedPort={setSelectedPort}
                floodgate={floodgate}
                setFloodgate={setFloodgate}
              />
              <BedrockPreview address={bedrockAddress} port={selectedPort} />
            </div>

            <GeyserStartSection
              status={status}
              disablePower={disablePower}
              pendingAction={pendingAction}
              isConfigured={isConfigured}
              killable={killable}
              onPower={triggerPowerAction}
            />
          </div>
        ) : (
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <FloodgateInfo
              floodgate={floodgate}
              setFloodgate={setFloodgate}
              onGoToGeyser={() => setActiveTab('geyser')}
            />
            <RecentChanges
              project={activeTab}
              buildInfo={buildInfo}
              buildLoading={buildLoading}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex flex-col items-center gap-3 border-t border-white/5 px-6 py-10 bg-[#303846]">
        <img
          src="/app/images/geyser/geyser-text-footer.svg"
          alt="GeyserMC"
          className="h-21 w-auto opacity-40 hover:opacity-100 transition-opacity duration-200 cursor-pointer"
          onClick={() => window.open('https://geysermc.org', '_blank')}
        />
        <p className="max-w-2xl text-center text-md text-[#eef9fd]">
          Foxomy is not affiliated with GeyserMC. Geyser and Floodgate are
          projects of the GeyserMC team. Build data is fetched live from
          download.geysermc.org.
        </p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Geyser install column                                               */
/* ------------------------------------------------------------------ */

interface SoftwareOption {
  value: string
  label: string
  logo: string
  jar: string
}

function SoftwareStep({
  options,
  serverSoftware,
  setServerSoftware,
  autoDetected,
}: {
  options: SoftwareOption[]
  serverSoftware: string
  setServerSoftware: (v: string) => void
  autoDetected: { label: string; rawType: string } | null
}) {
  return (
    <div>
      <h3 className="mb-1 text-lg font-semibold text-[#E3E3E3]">
        1. Select your server software
      </h3>
      <p className="mb-3 text-md text-[#E3E3E3]/60">
        Pick the platform your server runs on.
      </p>
      {autoDetected && (
        <div className="mb-3 flex w-fit max-w-full items-start gap-2 rounded-md border border-[#25c2a0]/30 bg-[#25c2a0]/10 px-3 py-1.5 text-md text-[#25c2a0]">
          <Check className="mt-1.5 h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0">
            Auto selected: {autoDetected.label}{' '}
            <span className="text-[#25c2a0]/60">
              (detected {autoDetected.rawType})
            </span>
          </span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((opt) => {
          const selected = serverSoftware === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setServerSoftware(opt.value)}
              className={`flex cursor-pointer items-center gap-3 rounded-md border-2 px-4 py-3 text-left transition ${
                selected
                  ? 'border-[#25c2a0] bg-[#25c2a0]/10'
                  : 'border-white/10 bg-white/[0.02] hover:border-[#25c2a0]/60 hover:bg-white/[0.04]'
              }`}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded border transition ${
                  selected
                    ? 'border-[#25c2a0] bg-[#25c2a0] text-[#0E161B]'
                    : 'border-white/25 bg-transparent'
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <img
                    src={opt.logo}
                    alt=""
                    className="h-5 w-5 shrink-0 object-contain"
                  />
                  <span className="text-lg font-semibold text-[#E3E3E3]">
                    {opt.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-lg text-[#25c2a0]">
                  <i className="fa-sharp fa-solid fa-file-arrow-down" />
                  <span className="truncate">{opt.jar}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PortStep({
  portOptions,
  selectedPort,
  setSelectedPort,
  floodgate,
  setFloodgate,
}: {
  portOptions: { value: string; label: string }[]
  selectedPort: string
  setSelectedPort: (v: string) => void
  floodgate: boolean
  setFloodgate: (v: boolean) => void
}) {
  return (
    <div>
      <h3 className="mb-1 text-lg font-semibold text-[#E3E3E3]">
        2. Bedrock port
      </h3>
      <p className="mb-3 text-md text-[#E3E3E3]/60">
        The port Bedrock Edition players will connect to.
      </p>
      <select
        value={selectedPort}
        onChange={(e) => setSelectedPort(e.target.value)}
        disabled={portOptions.length === 0}
        className="w-full cursor-pointer rounded-md border border-white/10 bg-white/[0.02] px-3 py-2.5 text-md text-[#E3E3E3] outline-none transition focus:border-[#25c2a0] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="" disabled className="bg-[#0E161B]">
          Select a port
        </option>
        {portOptions.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[#0E161B]">
            {opt.label}
          </option>
        ))}
      </select>

      <div className="mt-3">
        <FloodgateToggle floodgate={floodgate} setFloodgate={setFloodgate} />
      </div>
    </div>
  )
}

function RecentChanges({
  project,
  buildInfo,
  buildLoading,
}: {
  project: GeyserProject
  buildInfo: LatestBuildInfo | null
  buildLoading: boolean
}) {
  return (
    <div>
      <h2 className="mb-4 text-[20px] font-semibold text-[#E3E3E3]">
        Recent Changes:
      </h2>
      {buildLoading || !buildInfo ? (
        <div className="flex items-center gap-2 text-md text-[#E3E3E3]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      ) : buildInfo.changes.length === 0 ? (
        <p className="text-md text-[#E3E3E3]">No recent changes.</p>
      ) : (
        <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-2 text-md">
          {buildInfo.changes.map((c, i) => (
            <li key={`${c.commit}-${i}`} className="flex gap-1 leading-snug">
              <span className="shrink-0 select-none text-[#E3E3E3]">
                &bull;
              </span>
              <a
                href={commitUrl(project, c.commit)}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 font-mono font-medium text-[#25c2a0] hover:underline"
              >
                {c.commit.slice(0, 7)}
              </a>
              <span className="text-[#E3E3E3]">·</span>
              <span className="text-[#E3E3E3]">
                {renderSummary(project, c.summary)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Bedrock connection preview — mimics the Minecraft: Bedrock          */
/* "Add Server" screen so users know exactly what to type. Input style */
/* adapted from github.com/Jiyath5516F/Minecraft-CSS.                  */
/* ------------------------------------------------------------------ */

function BedrockPreview({
  address,
  port,
}: {
  address: string
  port: string
}) {
  return (
    <div className="font-minecraft border-2 border-[#1e1e1f] bg-[#48494a] p-4 shadow-[0_2px_4px_rgba(0,0,0,0.3)]">
      <p className="mb-3 text-sm text-[#E3E3E3]/60">
        In Minecraft: Bedrock → Play → Servers → Add Server
      </p>
      <div className="space-y-3">
        <BedrockField
          label="Server Address"
          value={address}
          placeholder="your.server.address"
        />
        {/* Beveled divider, same as the repo's <hr class="no-padding"> */}
        <div
          aria-hidden="true"
          className="-mx-4 border-t-[2.5px] border-b-[2.5px] border-t-[#333334] border-b-[#5a5b5c]"
        />
        <BedrockField label="Port" value={port} placeholder="19132" />
      </div>
    </div>
  )
}

function BedrockField({
  label,
  value,
  placeholder,
}: {
  label: string
  value: string
  placeholder: string
}) {
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<NodeJS.Timeout | null>(null)
  const copy = () => {
    if (!value) return
    navigator.clipboard.writeText(value)
    setCopied(true)
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 1500)
  }
  useEffect(() => {
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])
  return (
    <div>
      <p className="mb-1 text-md text-[#E3E3E3] [text-shadow:1px_1px_0_#1e1e1f]">
        {label}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={copy}
          title="Click to copy"
          className="min-w-0 flex-1 cursor-pointer truncate border-[3px] border-[#1e1e1f] bg-[#313233] px-2 py-2 text-left text-md text-[#E3E3E3] shadow-[inset_0_6px_#242425]"
        >
          {value || placeholder}
        </button>
        <button
          type="button"
          onClick={copy}
          className="flex w-[72px] shrink-0 cursor-pointer items-center justify-center border-[1.5px] border-[#1e1e1f] bg-[#3c8527] px-3 text-md text-[#E3E3E3] shadow-[inset_1.5px_1.5px_0_#4f913cbf,inset_-1.5px_-1.5px_0_#639d52] transition-colors hover:bg-[#2a641c]"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Step 3 — full-width start / stop + console                          */
/* ------------------------------------------------------------------ */

function GeyserStartSection({
  status,
  disablePower,
  pendingAction,
  isConfigured,
  killable,
  onPower,
}: {
  status: string | null
  disablePower: boolean
  pendingAction: PowerAction | null
  isConfigured: boolean
  killable: boolean
  onPower: (action: PowerAction) => void
}) {
  return (
    <div>
      <h3 className="mb-1 text-lg font-semibold text-[#E3E3E3]">
        3. Start the installation
      </h3>
      <p className="mb-3 text-md text-[#E3E3E3]/60">
        Click <strong className="text-[#E3E3E3]">Start</strong> to boot your
        server into install mode. Track progress in the console below. If your
        server is running, stop it first.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={
            disablePower ||
            status !== 'offline' ||
            pendingAction !== null ||
            !isConfigured
          }
          onClick={() => onPower('start')}
          className="inline-flex cursor-pointer items-center justify-center rounded-md bg-[#25c2a0] px-5 py-2.5 text-md font-semibold text-[#0E161B] transition hover:bg-[#2ad4af] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pendingAction === 'start' ? (
            <Spinner size="sm" className="mr-2" />
          ) : null}
          Start
        </button>
        <button
          type="button"
          disabled={
            disablePower || status === 'offline' || pendingAction !== null
          }
          onClick={() => onPower(killable ? 'kill' : 'stop')}
          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-red-500/40 bg-red-500/10 px-5 py-2.5 text-md font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pendingAction === 'stop' || pendingAction === 'kill' ? (
            <Spinner size="sm" className="mr-2" />
          ) : null}
          {killable ? 'Kill' : 'Stop'}
        </button>
      </div>
      <div className="mt-4 overflow-hidden">
        <MiniConsole height={300} />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Floodgate info column                                              */
/* ------------------------------------------------------------------ */

function FloodgateInfo({
  floodgate,
  setFloodgate,
  onGoToGeyser,
}: {
  floodgate: boolean
  setFloodgate: (v: boolean) => void
  onGoToGeyser: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#25c2a0]/25 bg-[#25c2a0]/[0.07] p-4 text-md text-[#E3E3E3]/80">
        Floodgate is installed automatically alongside Geyser when enabled. It
        lets Bedrock players join without a paid Java Edition account. Use the
        toggle below, then start the installer from the{' '}
        <button
          type="button"
          onClick={onGoToGeyser}
          className="cursor-pointer font-medium text-[#25c2a0] hover:underline"
        >
          Geyser tab
        </button>
        .
      </div>

      <FloodgateToggle floodgate={floodgate} setFloodgate={setFloodgate} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function FloodgateToggle({
  floodgate,
  setFloodgate,
}: {
  floodgate: boolean
  setFloodgate: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={() => setFloodgate(!floodgate)}
      className="flex w-full cursor-pointer items-start gap-3 rounded-md border-2 border-white/10 bg-white/[0.02] px-4 py-3 text-left transition hover:border-white/20"
    >
      <span
        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border transition ${
          floodgate
            ? 'border-[#25c2a0] bg-[#25c2a0] text-[#0E161B]'
            : 'border-white/25 bg-transparent'
        }`}
      >
        {floodgate && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </span>
      <span>
        <span className="block text-lg font-medium text-[#E3E3E3]">
          Install Floodgate
        </span>
        <span className="mt-0.5 block text-md text-[#E3E3E3]/60">
          Lets Bedrock players join without a paid Java Edition account.
          (Recommended)
        </span>
      </span>
    </button>
  )
}

function GeyserAlert({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
      <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-red-200/80">{children}</p>
      </div>
    </div>
  )
}
