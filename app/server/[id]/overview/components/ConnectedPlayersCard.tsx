'use client'

import { useState, useEffect, useMemo } from 'react'
import { Settings, UserX, Users, Loader2, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useMinecraftPingStore } from '@/stores/minecraftPingStore'
import { useWebSocketStore } from '@/stores/websocketStore'
import { useServerStore } from '@/stores/serverStore'
import MinecraftPingPreferencesModal from '@/app/components/MinecraftPingPreferencesModal'
import { toast } from 'sonner'
import Image from 'next/image'

export default function ConnectedPlayersCard() {
  const [pingPrefsOpen, setPingPrefsOpen] = useState(false)
  const [selectedPlayers, setSelectedPlayers] = useState<Set<string>>(new Set())
  const [isKicking, setIsKicking] = useState(false)

  const { server, status } = useServerStore()
  const { sendCommand } = useWebSocketStore()
  const {
    playerCount,
    maxPlayers,
    playerSample,
    isPingDisabled,
    pingMethod,
    isLoadingPlayers,
    removePlayersOptimistically,
  } = useMinecraftPingStore()

  // Sort players alphabetically
  const sortedPlayers = useMemo(() => {
    return [...playerSample].sort((a, b) =>
      a.name.toLowerCase().localeCompare(b.name.toLowerCase())
    )
  }, [playerSample])

  // Only remove selection for players that left (preserve selection for still-online players)
  useEffect(() => {
    const currentPlayerNames = new Set(playerSample.map((p) => p.name))
    setSelectedPlayers((prev) => {
      const newSet = new Set<string>()
      prev.forEach((name) => {
        if (currentPlayerNames.has(name)) {
          newSet.add(name)
        }
      })
      return newSet
    })
  }, [playerSample])

  // Get server allocation for ping preferences modal
  const getServerAllocation = () => {
    if (!server?.allocations?.length) return { address: '', port: 25565 }
    const defaultAllocation = server.allocations.find((a) => a.is_default)
    const allocation = defaultAllocation || server.allocations[0]
    return { address: allocation.ip, port: allocation.port }
  }

  const { address, port } = getServerAllocation()

  const handleSelectPlayer = (playerName: string, checked: boolean) => {
    setSelectedPlayers((prev) => {
      const newSet = new Set(prev)
      if (checked) {
        newSet.add(playerName)
      } else {
        newSet.delete(playerName)
      }
      return newSet
    })
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedPlayers(new Set(sortedPlayers.map((p) => p.name)))
    } else {
      setSelectedPlayers(new Set())
    }
  }

  const handleKickSelected = async () => {
    if (selectedPlayers.size === 0) return

    setIsKicking(true)
    const playersToKick = Array.from(selectedPlayers)

    // Optimistically remove players from the list immediately
    removePlayersOptimistically(playersToKick)
    setSelectedPlayers(new Set())

    try {
      for (const playerName of playersToKick) {
        sendCommand(`kick ${playerName}`)
        // Small delay between kicks to avoid overwhelming the server
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      toast.success(
        `Kicked ${playersToKick.length} player${
          playersToKick.length > 1 ? 's' : ''
        }`
      )
    } catch (error) {
      toast.error('Failed to kick players')
      console.error('Kick error:', error)
    } finally {
      setIsKicking(false)
    }
  }

  const isServerOnline = status === 'running'
  const hasPlayers = sortedPlayers.length > 0
  const allSelected =
    hasPlayers && selectedPlayers.size === sortedPlayers.length
  const someSelected = selectedPlayers.size > 0

  return (
    <>
      <div className="bg-white dark:bg-card rounded-lg border overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-muted-foreground" />
            <h3 className="font-semibold">Connected Players</h3>
            <span className="text-sm text-muted-foreground">
              {isPingDisabled || !isServerOnline ? (
                '--'
              ) : isLoadingPlayers ? (
                <Loader2 className="w-3 h-3 animate-spin inline" />
              ) : (
                `${playerCount}/${maxPlayers}`
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {someSelected && isServerOnline && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleKickSelected}
                disabled={isKicking}
              >
                {isKicking ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <UserX className="w-4 h-4 mr-1" />
                )}
                Kick ({selectedPlayers.size})
              </Button>
            )}
            <button
              onClick={() => setPingPrefsOpen(true)}
              className="p-2 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title="Ping settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Player List */}
        <div className="divide-y">
          {isPingDisabled ? (
            <div className="p-8 text-center text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Pinging is disabled</p>
              <p className="text-sm">
                Enable pinging in settings to see players
              </p>
            </div>
          ) : !isServerOnline ? (
            <div className="p-8 text-center text-muted-foreground">
              <WifiOff className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Server is offline</p>
            </div>
          ) : isLoadingPlayers ? (
            <div className="p-8 text-center text-muted-foreground">
              <Loader2 className="w-12 h-12 mx-auto mb-3 animate-spin opacity-50" />
              <p>Loading players...</p>
            </div>
          ) : !hasPlayers ? (
            <div className="p-8 text-center text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No players online</p>
              {pingMethod === 'websocket' && (
                <p className="text-sm mt-1">Player list updates every second</p>
              )}
              {pingMethod === 'multicraft' && (
                <p className="text-sm mt-1">Using legacy Multicraft ping</p>
              )}
            </div>
          ) : (
            <>
              {/* Select All Header */}
              <div className="flex items-center gap-3 px-4 py-2 bg-muted/30">
                <Checkbox
                  id="select-all"
                  checked={allSelected}
                  onCheckedChange={handleSelectAll}
                />
                <label
                  htmlFor="select-all"
                  className="text-sm text-muted-foreground cursor-pointer flex-1"
                >
                  {allSelected ? 'Deselect all' : 'Select all'}
                </label>
              </div>

              {/* Player Rows */}
              {sortedPlayers.map((player) => (
                <div
                  key={player.name}
                  className={`flex items-center gap-3 px-4 py-2 hover:bg-muted/50 transition-colors ${
                    selectedPlayers.has(player.name) ? 'bg-muted/30' : ''
                  }`}
                >
                  <Checkbox
                    id={`player-${player.name}`}
                    checked={selectedPlayers.has(player.name)}
                    onCheckedChange={(checked) =>
                      handleSelectPlayer(player.name, checked as boolean)
                    }
                  />
                  <div className="relative w-6 h-6 rounded overflow-hidden bg-muted flex-shrink-0">
                    <Image
                      src={`https://vzge.me/face/256/${player.name}`}
                      alt={player.name}
                      width={24}
                      height={24}
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                  <label
                    htmlFor={`player-${player.name}`}
                    className="text-sm cursor-pointer flex-1"
                  >
                    {player.name}
                  </label>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Ping Settings Modal */}
      <MinecraftPingPreferencesModal
        open={pingPrefsOpen}
        onOpenChange={setPingPrefsOpen}
        address={address}
        port={port}
      />
    </>
  )
}
