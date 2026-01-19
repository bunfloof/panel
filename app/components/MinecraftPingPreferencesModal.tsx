'use client'

import { useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { useMinecraftPingStore } from '@/stores/minecraftPingStore'
import { Loader2 } from 'lucide-react'

interface MinecraftPingPreferencesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  address: string
  port: number
}

export default function MinecraftPingPreferencesModal({
  open,
  onOpenChange,
  address,
  port,
}: MinecraftPingPreferencesModalProps) {
  const {
    preferences,
    preferencesLoading,
    pingMethod,
    multicraftInterval,
    setPreferences,
    getPreferences,
    setPingMethod,
    setMulticraftInterval,
  } = useMinecraftPingStore()

  // Silently refresh preferences when modal opens (no loading spinner)
  // Initial preferences are already fetched on connect
  useEffect(() => {
    if (open && pingMethod === 'websocket') {
      getPreferences(address, port, false)
    }
  }, [open, address, port, pingMethod, getPreferences])

  const handlePingEnabledChange = (enabled: boolean) => {
    setPreferences(address, port, enabled, preferences.isBedrock)
  }

  const handleBedrockChange = (isBedrock: boolean) => {
    setPreferences(address, port, preferences.pingEnabled, isBedrock)
  }

  const handlePingMethodChange = (useMulticraft: boolean) => {
    setPingMethod(useMulticraft ? 'multicraft' : 'websocket')
  }

  const handleIntervalChange = (value: string) => {
    const seconds = parseInt(value, 10)
    if (!isNaN(seconds)) {
      setMulticraftInterval(seconds)
    }
  }

  const isMulticraft = pingMethod === 'multicraft'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[380px]">
        <DialogHeader>
          <DialogTitle>Ping Settings</DialogTitle>
          <DialogDescription>
            Configure how this Minecraft server is pinged.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Ping Method Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="ping-method" className="text-sm font-medium">
                Legacy Multicraft Ping
              </Label>
              <p className="text-xs text-muted-foreground">
                Spams your console with list like Multicraft does it
              </p>
            </div>
            <Switch
              id="ping-method"
              checked={isMulticraft}
              onCheckedChange={handlePingMethodChange}
            />
          </div>

          {/* Multicraft Interval - only show when multicraft is enabled */}
          {isMulticraft && (
            <div className="space-y-2">
              <Label
                htmlFor="multicraft-interval"
                className="text-sm font-medium"
              >
                Ping Interval (seconds)
              </Label>
              <Input
                id="multicraft-interval"
                type="number"
                min={5}
                max={300}
                value={multicraftInterval}
                onChange={(e) => handleIntervalChange(e.target.value)}
                className="h-8"
              />
              <p className="text-xs text-muted-foreground">
                How often to send minecraft:list (5-300 seconds)
              </p>
            </div>
          )}

          {/* Websocket options - only show when using websocket mode */}
          {!isMulticraft && (
            <>
              {preferencesLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  {/* Enable Pinging */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="ping-enabled"
                        className="text-sm font-medium"
                      >
                        Enable Pinging
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Show player count in the sidebar
                      </p>
                    </div>
                    <Switch
                      id="ping-enabled"
                      checked={preferences.pingEnabled}
                      onCheckedChange={handlePingEnabledChange}
                    />
                  </div>

                  {/* Bedrock Server */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor="is-bedrock"
                        className="text-sm font-medium"
                      >
                        Bedrock Server
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Use Bedrock protocol for pinging
                      </p>
                    </div>
                    <Switch
                      id="is-bedrock"
                      checked={preferences.isBedrock}
                      onCheckedChange={handleBedrockChange}
                      disabled={!preferences.pingEnabled}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
