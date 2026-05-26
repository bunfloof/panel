'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Globe, RefreshCw, Check, Sparkles, Loader2 } from 'lucide-react'
import {
  BERO_DOWNLOAD_REGIONS,
  BeroDownloadRegion,
  BeroDownloadRegionId,
  DEFAULT_BERO_REGION_ID,
} from '@/config/kopia'
import { useBeroRegionStore } from '@/stores/beroRegionStore'
import {
  BeroLargeDialog,
  BeroLargeDialogContent,
  BeroLargeDialogDescription,
  BeroLargeDialogHeader,
  BeroLargeDialogTitle,
} from './BeroLargeDialog'
import { BeroSignalBar, pingToSignalState } from './BeroSignalBar'

// How often we ping each endpoint (ms). Matches the front app's cadence.
const PING_INTERVAL_MS = 2000

// Per-ping timeout - anything slower than this is treated as the current
// best-effort sample. Prevents lone slow requests from blocking auto-pick.
const PING_TIMEOUT_MS = 5000

// Minimum number of successful samples before we feel confident enough to
// update the auto-selected region. Keeps the auto-pick stable.
const MIN_SAMPLES_FOR_AUTO = 2

/**
 * Ping a download endpoint by issuing a no-cors fetch and measuring the
 * round-trip time. The response is opaque (we cannot read it), but the
 * promise resolves once the network handshake completes, which is what we
 * actually care about for latency.
 */
async function pingEndpoint(url: string, signal: AbortSignal): Promise<number> {
  const start = performance.now()
  // Cache-buster avoids any intermediary cache short-circuiting the request.
  const target = `${url}/api/v1/download?_=${Date.now()}-${Math.random()}`
  await fetch(target, {
    method: 'GET',
    mode: 'no-cors',
    cache: 'no-store',
    signal,
    // Keepalive helps Chromium reuse the connection across pings so we
    // measure RTT, not handshake time.
    keepalive: true,
  })
  return performance.now() - start
}

export function BeroRegionSelector() {
  const [open, setOpen] = useState(false)
  const [pings, setPings] = useState<Record<BeroDownloadRegionId, number | null>>(
    () => {
      const initial: Record<string, number | null> = {}
      BERO_DOWNLOAD_REGIONS.forEach((r) => {
        initial[r.id] = null
      })
      return initial as Record<BeroDownloadRegionId, number | null>
    }
  )
  const [pollingBar, setPollingBar] = useState(0)
  const [pollingDirection, setPollingDirection] = useState(1)
  // Tracks how many successful samples we have per region. The auto-pick only
  // changes once we have enough samples to trust the lowest value.
  const sampleCountsRef = useRef<Record<BeroDownloadRegionId, number>>(
    Object.fromEntries(
      BERO_DOWNLOAD_REGIONS.map((r) => [r.id, 0])
    ) as Record<BeroDownloadRegionId, number>
  )
  const intervalsRef = useRef<Record<string, ReturnType<typeof setInterval>>>({})
  const abortControllersRef = useRef<Record<string, AbortController>>({})

  const {
    manualRegionId,
    autoRegionId,
    setManualRegion,
    setAutoRegion,
  } = useBeroRegionStore()

  // Polling-bar bounce animation
  useEffect(() => {
    const interval = setInterval(() => {
      setPollingBar((prev) => {
        const next = prev + pollingDirection
        if (next >= 5) {
          setPollingDirection(-1)
          return 3
        }
        if (next < 0) {
          setPollingDirection(1)
          return 1
        }
        return next
      })
    }, 150)
    return () => clearInterval(interval)
  }, [pollingDirection])

  // Start (or restart) ping measurements for every region.
  const startPingMeasurements = useCallback(() => {
    // Reset all pings to null (polling state) and clear sample counts.
    const reset: Record<string, number | null> = {}
    BERO_DOWNLOAD_REGIONS.forEach((r) => {
      reset[r.id] = null
      sampleCountsRef.current[r.id] = 0
    })
    setPings(reset as Record<BeroDownloadRegionId, number | null>)

    // Tear down any in-flight requests / intervals from the previous run.
    Object.values(intervalsRef.current).forEach(clearInterval)
    Object.values(abortControllersRef.current).forEach((c) => c.abort())
    intervalsRef.current = {}
    abortControllersRef.current = {}

    BERO_DOWNLOAD_REGIONS.forEach((region) => {
      const sample = async () => {
        const controller = new AbortController()
        abortControllersRef.current[region.id] = controller
        const timeoutId = setTimeout(() => controller.abort(), PING_TIMEOUT_MS)
        try {
          const ping = await pingEndpoint(region.url, controller.signal)
          clearTimeout(timeoutId)
          setPings((prev) => {
            const previous = prev[region.id]
            // Keep the minimum seen so far - mirrors the front app behavior
            // and smooths out transient spikes.
            const next =
              previous === null || previous < 0 || ping < previous
                ? ping
                : previous
            return { ...prev, [region.id]: next }
          })
          sampleCountsRef.current[region.id] += 1
        } catch {
          clearTimeout(timeoutId)
          setPings((prev) => {
            // Only mark as error if we have NO successful samples yet -
            // otherwise we'd flip a known-good region back to ERR on a single
            // transient failure.
            if (sampleCountsRef.current[region.id] > 0) return prev
            return { ...prev, [region.id]: -1 }
          })
        }
      }

      // Kick off an immediate first sample, then repeat.
      void sample()
      intervalsRef.current[region.id] = setInterval(sample, PING_INTERVAL_MS)
    })
  }, [])

  // Kick off ping measurements once on mount, keep them running for the
  // lifetime of the component so the modal always shows fresh data when opened.
  useEffect(() => {
    startPingMeasurements()
    return () => {
      Object.values(intervalsRef.current).forEach(clearInterval)
      Object.values(abortControllersRef.current).forEach((c) => c.abort())
    }
  }, [startPingMeasurements])

  // Recompute the auto-region whenever pings change. Only writes to the store
  // when the chosen region actually changes to avoid render thrash.
  useEffect(() => {
    // Need at least one region with enough samples before we trust the pick.
    const candidates = BERO_DOWNLOAD_REGIONS.filter((r) => {
      const ping = pings[r.id]
      return (
        ping !== null &&
        ping >= 0 &&
        sampleCountsRef.current[r.id] >= MIN_SAMPLES_FOR_AUTO
      )
    })

    if (candidates.length === 0) return

    const lowest = candidates.reduce((best, current) => {
      const bestPing = pings[best.id] ?? Infinity
      const currentPing = pings[current.id] ?? Infinity
      return currentPing < bestPing ? current : best
    })

    if (lowest.id !== autoRegionId) {
      setAutoRegion(lowest.id)
    }
  }, [pings, autoRegionId, setAutoRegion])

  // Sort regions for display: by ping (best first), unknown/error last.
  // The "default" region keeps its first slot when in polling state so it
  // doesn't jump around while pings come in.
  const sortedRegions = [...BERO_DOWNLOAD_REGIONS].sort((a, b) => {
    const pa = pings[a.id]
    const pb = pings[b.id]
    if (pa === null && pb === null) return 0
    if (pa === null || pa < 0) return 1
    if (pb === null || pb < 0) return -1
    return pa - pb
  })

  const effectiveRegionId = manualRegionId ?? autoRegionId
  const effectiveRegion =
    BERO_DOWNLOAD_REGIONS.find((r) => r.id === effectiveRegionId) ??
    BERO_DOWNLOAD_REGIONS[0]
  const effectivePing = pings[effectiveRegion.id]

  const handleSelect = (region: BeroDownloadRegion) => {
    setManualRegion(region.id)
  }

  const handleClearManual = () => {
    setManualRegion(null)
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        title="Choose download region"
      >
        <Image
          src={effectiveRegion.flagIcon}
          alt=""
          width={20}
          height={14}
          className="object-contain mr-2 inline-block"
          unoptimized
        />
        <span className="hidden sm:inline">Download Region:&nbsp;</span>
        <span className="font-medium">{effectiveRegion.shortName}</span>
        {effectivePing !== null && effectivePing >= 0 && (
          <span className="ml-2 text-xs text-muted-foreground font-mono">
            {Math.round(effectivePing)}ms
          </span>
        )}
        {effectivePing === null && (
          <Loader2 className="h-3 w-3 ml-2 animate-spin text-muted-foreground" />
        )}
        {!manualRegionId && (
          <span className="ml-2 hidden md:inline text-xs text-muted-foreground">
            (auto)
          </span>
        )}
      </Button>

      <BeroLargeDialog open={open} onOpenChange={setOpen}>
        <BeroLargeDialogContent>
          <BeroLargeDialogHeader>
            <BeroLargeDialogTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Bero Backup Download Region
            </BeroLargeDialogTitle>
            <BeroLargeDialogDescription>
              Your backups are replicated to multiple geographical Bero servers. Choose which region your backups will be downloaded from.
            </BeroLargeDialogDescription>
          </BeroLargeDialogHeader>

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-muted-foreground">
              {manualRegionId ? (
                <span>
                  Using <strong>manually selected</strong> region. We&apos;ll
                  stop auto-picking until you switch back to Auto.
                </span>
              ) : (
                <span>
                  Auto-picking the lowest-ping region. Default while pings load
                  is <strong>Dallas</strong>.
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={startPingMeasurements}
              className="text-muted-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Refresh pings
            </Button>
          </div>

          {/* Auto option */}
          <button
            onClick={handleClearManual}
            className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-colors text-left cursor-pointer ${
              manualRegionId === null
                ? 'border-primary bg-primary/5'
                : 'border-border hover:bg-muted/40'
            }`}
          >
            <div
              className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                manualRegionId === null
                  ? 'border-primary bg-primary/10'
                  : 'border-muted-foreground/40'
              }`}
            >
              {manualRegionId === null && (
                <Check className="w-3 h-3 text-primary" />
              )}
            </div>
            <Sparkles className="h-4 w-4 text-primary" />
            <div className="flex-1 min-w-0">
              <div className="font-medium">Auto</div>
              <div className="text-xs text-muted-foreground">
                Currently using:{' '}
                <span className="font-mono">
                  {
                    (
                      BERO_DOWNLOAD_REGIONS.find(
                        (r) => r.id === autoRegionId
                      ) ?? BERO_DOWNLOAD_REGIONS[0]
                    ).shortName
                  }
                </span>
                {autoRegionId === DEFAULT_BERO_REGION_ID &&
                  (() => {
                    // Show "fallback" hint until at least one region has
                    // enough samples to be considered.
                    const anyMeasured = BERO_DOWNLOAD_REGIONS.some(
                      (r) =>
                        sampleCountsRef.current[r.id] >= MIN_SAMPLES_FOR_AUTO
                    )
                    return !anyMeasured ? (
                      <span className="ml-1.5 text-amber-600 dark:text-amber-400">
                        (fallback while measuring)
                      </span>
                    ) : null
                  })()}
              </div>
            </div>
          </button>

          {/* Region list */}
          <div className="flex flex-col gap-2 mt-2">
            {sortedRegions.map((region) => {
              const ping = pings[region.id]
              const signalState = pingToSignalState(ping)
              const pingText =
                ping === null
                  ? '...'
                  : ping < 0
                    ? 'ERR'
                    : `${Math.round(ping)}ms`
              const isManuallySelected = manualRegionId === region.id
              const isAutoPick =
                manualRegionId === null && autoRegionId === region.id

              return (
                <button
                  key={region.id}
                  onClick={() => handleSelect(region)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-colors text-left cursor-pointer ${
                    isManuallySelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-muted/40'
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      isManuallySelected
                        ? 'border-primary bg-primary/10'
                        : 'border-muted-foreground/40'
                    }`}
                  >
                    {isManuallySelected && (
                      <Check className="w-3 h-3 text-primary" />
                    )}
                  </div>

                  <Image
                    src={region.flagIcon}
                    alt=""
                    width={28}
                    height={20}
                    className="object-contain flex-shrink-0 rounded-[1px]"
                    unoptimized
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{region.name}</span>
                      {isAutoPick && !manualRegionId && (
                        <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/30">
                          Auto
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono truncate">
                      {region.url}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <BeroSignalBar
                      state={signalState}
                      pollingBar={pollingBar}
                      pixelSize={2.5}
                    />
                    <span className="text-sm text-muted-foreground font-mono min-w-[55px] text-right">
                      {pingText}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </BeroLargeDialogContent>
      </BeroLargeDialog>
    </>
  )
}
