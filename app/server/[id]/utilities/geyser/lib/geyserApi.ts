// Client-side helpers for the public GeyserMC download API
// (https://download.geysermc.org/v2). Deliberately kept inside the geyser
// route so the panel's own /api layer stays untouched — nothing here talks to
// the panel backend, it only mirrors what geysermc.org/download itself does.

export type GeyserProject = 'geyser' | 'floodgate'

export interface GeyserChange {
  commit: string
  summary: string
  message: string
}

export interface GeyserDownload {
  name: string
  sha256: string
}

export interface GeyserBuild {
  build: number
  time: string
  channel: string
  promoted: boolean
  changes: GeyserChange[]
  downloads: Record<string, GeyserDownload>
}

export interface LatestBuildInfo {
  project: GeyserProject
  projectName: string
  version: string
  /** The build with the highest build number — what the website surfaces. */
  build: GeyserBuild
  /** Every change across the version's builds, newest first (the "Recent Changes" feed). */
  changes: GeyserChange[]
}

const API_BASE = 'https://download.geysermc.org/v2/projects'

const GITHUB_REPO: Record<GeyserProject, string> = {
  geyser: 'GeyserMC/Geyser',
  floodgate: 'GeyserMC/Floodgate',
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`GeyserMC download API returned ${res.status}`)
  }
  return res.json() as Promise<T>
}

/**
 * Resolve the latest build of a project: pick the newest version, then the
 * highest build number within it. The "Recent Changes" feed is every commit
 * across that version's builds, newest first — matching geysermc.org/download.
 */
export async function fetchLatestBuild(
  project: GeyserProject,
  signal?: AbortSignal
): Promise<LatestBuildInfo> {
  const meta = await getJson<{ project_name: string; versions: string[] }>(
    `${API_BASE}/${project}`,
    signal
  )
  const version = meta.versions[meta.versions.length - 1]

  const data = await getJson<{ builds: GeyserBuild[] }>(
    `${API_BASE}/${project}/versions/${version}/builds`,
    signal
  )

  const builds = [...data.builds].sort((a, b) => a.build - b.build)
  const latest = builds[builds.length - 1]
  const changes = builds.flatMap((b) => b.changes).reverse()

  return {
    project,
    projectName: meta.project_name,
    version,
    build: latest,
    changes,
  }
}

export function commitUrl(project: GeyserProject, commit: string): string {
  return `https://github.com/${GITHUB_REPO[project]}/commit/${commit}`
}

export function pullUrl(project: GeyserProject, pr: string): string {
  return `https://github.com/${GITHUB_REPO[project]}/pull/${pr}`
}

/** "6/19/2026" — deterministic US-style date, like the website's build line. */
export function formatBuildDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
}
