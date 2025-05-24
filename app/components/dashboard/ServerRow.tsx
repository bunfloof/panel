import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Server,
  HardDrive,
  MemoryStick as Memory,
  Cpu,
  Network,
} from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { formatBytes } from '@/lib/formatters'

type ServerResourcesProps = {
  status: 'running' | 'starting' | 'offline' | null
  isSuspended: boolean
  cpuUsagePercent: number
  memoryUsageInBytes: number
  diskUsageInBytes: number
}

type ServerProps = {
  id: string
  uuid: string
  name: string
  description?: string
  allocations: {
    ip: string
    port: number
    alias?: string
    isDefault: boolean
  }[]
  limits: {
    memory: number
    disk: number
    cpu: number
  }
  status?: string
  isTransferring?: boolean
  isInstalling?: boolean
  isSuspended?: boolean
  resources?: ServerResourcesProps
}

type ServerRowProps = {
  server: ServerProps
  className?: string
}

export default function ServerRow({ server, className = '' }: ServerRowProps) {
  const [isSuspended, setIsSuspended] = useState(
    server.isSuspended || server.status === 'suspended'
  )
  const [stats, setStats] = useState<ServerResourcesProps | null>(
    server.resources || null
  )

  useEffect(() => {
    setIsSuspended(server.isSuspended || server.status === 'suspended')
    setStats(server.resources || null)
  }, [server.isSuspended, server.status, server.resources])

  // Alarm state calculations
  const alarms = {
    cpu: false,
    memory: false,
    disk: false,
  }

  if (stats) {
    alarms.cpu =
      server.limits.cpu === 0
        ? false
        : stats.cpuUsagePercent >= server.limits.cpu * 0.9
    alarms.memory =
      server.limits.memory > 0 &&
      stats.memoryUsageInBytes / (server.limits.memory * 1024 * 1024) >= 0.9
    alarms.disk =
      server.limits.disk === 0
        ? false
        : stats.diskUsageInBytes / (server.limits.disk * 1024 * 1024) >= 0.9
  }

  const diskLimit =
    server.limits.disk !== 0
      ? formatBytes(server.limits.disk * 1024 * 1024)
      : 'Unlimited'
  const memoryLimit =
    server.limits.memory !== 0
      ? formatBytes(server.limits.memory * 1024 * 1024)
      : 'Unlimited'
  const cpuLimit =
    server.limits.cpu !== 0 ? `${server.limits.cpu} %` : 'Unlimited'

  // Determine server status class for the status bar
  const getStatusBarClass = () => {
    if (isSuspended || (!stats?.status && !server.isInstalling))
      return 'bg-red-500'
    if (stats?.status === 'running') return 'bg-green-500'
    if (stats?.status === 'starting' || server.isInstalling)
      return 'bg-yellow-500'
    return 'bg-red-500'
  }

  const getDefaultAllocation = () => {
    const defaultAlloc = server.allocations.find((alloc) => alloc.isDefault)
    if (!defaultAlloc) return null
    return `${defaultAlloc.alias || defaultAlloc.ip}:${defaultAlloc.port}`
  }

  const defaultAllocation = getDefaultAllocation()

  return (
    <Link
      href={`/server/${server.id}/console`}
      className={`relative grid grid-cols-12 gap-4 rounded-lg border bg-primary-foreground p-4 transition-all ${className} hover:bg-accent`}
    >
      {/* Status indicator bar */}
      <div
        className={`absolute right-0 z-20 m-1 h-[calc(100%-0.5rem)] w-2 rounded-full opacity-50 transition-all duration-150 ${getStatusBarClass()} hover:opacity-75`}
      />

      {/* Server info */}
      <div className="col-span-12 flex items-center sm:col-span-5 lg:col-span-5">
        <div className="mr-4">
          <Server size={20} />
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <p className="break-words text-lg">{server.name}</p>
          {server.description && (
            <p className="truncate text-sm text-muted-foreground">
              {server.description}
            </p>
          )}
        </div>
      </div>

      {/* Allocation info - hidden on mobile */}
      <div className="hidden flex-1 lg:col-span-3 lg:block">
        <div className="flex justify-center">
          <Network size={16} />
          <p className="ml-2 text-sm text-muted-foreground">
            {defaultAllocation || 'No allocation'}
          </p>
        </div>
      </div>

      {/* Stats section */}
      <div className="hidden items-baseline justify-center sm:col-span-7 sm:flex lg:col-span-4">
        {!stats || isSuspended ? (
          isSuspended ? (
            <div className="flex-1 text-center">
              <span className="rounded bg-red-500 px-2 py-1 text-xs text-red-100">
                {server.status === 'suspended'
                  ? 'Suspended'
                  : 'Connection Error'}
              </span>
            </div>
          ) : server.isTransferring || server.isInstalling ? (
            <div className="flex-1 text-center">
              <span className="rounded bg-secondary px-2 py-1 text-xs">
                {server.isTransferring
                  ? 'Transferring'
                  : server.isInstalling
                  ? 'Installing'
                  : server.status === 'restoring_backup'
                  ? 'Restoring Backup'
                  : 'Unavailable'}
              </span>
            </div>
          ) : (
            <div className="flex justify-center">
              <Spinner size="sm" />
              <span className="ml-2 text-sm text-muted-foreground">
                Loading stats...
              </span>
            </div>
          )
        ) : (
          <>
            {/* CPU */}
            <div className="ml-4 flex-1 hidden sm:block">
              <div className="flex justify-center">
                <Cpu size={16} className={alarms.cpu ? 'text-red-400' : ''} />
                <p
                  className={`ml-2 text-sm ${
                    alarms.cpu ? 'text-red-400' : 'text-muted-foreground'
                  }`}
                >
                  {stats.cpuUsagePercent.toFixed(2)} %
                </p>
              </div>
              <p className="mt-1 text-center text-xs ">of {cpuLimit}</p>
            </div>

            {/* Memory */}
            <div className="ml-4 flex-1 hidden sm:block">
              <div className="flex justify-center">
                <Memory
                  size={16}
                  className={alarms.memory ? 'text-red-400' : ''}
                />
                <p
                  className={`ml-2 text-sm ${
                    alarms.memory ? 'text-red-400' : 'text-muted-foreground'
                  }`}
                >
                  {formatBytes(stats.memoryUsageInBytes)}
                </p>
              </div>
              <p className="mt-1 text-center text-xs">of {memoryLimit}</p>
            </div>

            {/* Disk */}
            <div className="ml-4 flex-1 hidden sm:block">
              <div className="flex justify-center">
                <HardDrive
                  size={16}
                  className={alarms.disk ? 'text-red-400' : ''}
                />
                <p
                  className={`ml-2 text-sm ${
                    alarms.disk ? 'text-red-400' : 'text-muted-foreground'
                  }`}
                >
                  {formatBytes(stats.diskUsageInBytes)}
                </p>
              </div>
              <p className="mt-1 text-center text-xs ">of {diskLimit}</p>
            </div>
          </>
        )}
      </div>
    </Link>
  )
}
