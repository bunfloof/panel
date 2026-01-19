'use client'
import { useServerStore } from '@/stores/serverStore'
import { useExtendedServerStore } from '@/stores/extendedServerStore'
import PowerRow from './components/PowerRow'
import ServerNameRow from './components/ServerNameRow'
import SubdomainRow from './components/SubdomainRow'
import IPPortRow from './components/IPPortRow'
import MinecraftPropertyRow from './components/MinecraftPropertyRow'
import ServerJarRow from './components/ServerJarRow'
import ServerIconRow from './components/ServerIconRow'
import KopiaBackupScheduleRow from './components/KopiaBackupScheduleRow'
import InfoCards from './components/InfoCards'
import ConnectedPlayersCard from './components/ConnectedPlayersCard'

export default function OverviewPage() {
  const { server } = useServerStore()
  const { isMinecraftNest } = useExtendedServerStore()

  const isMinecraft = isMinecraftNest()

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Overview</h1>
        <p className="text-muted-foreground">
          Server information and control panel
        </p>
      </div>

      <div className="bg-white dark:bg-card rounded-lg border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <tbody>
              {/* Power Controls */}
              <PowerRow />

              {/* Server Name */}
              <ServerNameRow />

              {/* Player Slots - Minecraft only */}
              {isMinecraft && (
                <MinecraftPropertyRow
                  property="max-players"
                  label="Player Slots"
                  placeholder="20"
                />
              )}

              {/* Subdomain - Minecraft only */}
              {isMinecraft && <SubdomainRow />}

              {/* IP:Port Address */}
              <IPPortRow />

              {/* Resource Limits */}
              {server?.limits && (
                <>
                  <tr className="border-b odd:bg-muted/20">
                    <th className="p-4 text-left font-medium text-muted-foreground">
                      Memory
                    </th>
                    <td className="px-4 text-sm">{server.limits.memory} MB</td>
                  </tr>
                </>
              )}

              {/* World - Minecraft only */}
              {isMinecraft && (
                <MinecraftPropertyRow
                  property="level-name"
                  label="World"
                  placeholder="world"
                  className="even:bg-muted/20"
                />
              )}

              {/* Server JAR - Minecraft only */}
              {isMinecraft && <ServerJarRow />}

              {/* Server Icon - Minecraft only */}
              {isMinecraft && <ServerIconRow />}

              {/* Automatic Backups */}
              <KopiaBackupScheduleRow />
            </tbody>
          </table>
        </div>
      </div>

      {/* Connected Players Card - Minecraft only */}
      {isMinecraft && (
        <div className="mt-6">
          <ConnectedPlayersCard />
        </div>
      )}

      {/* Info Cards */}
      {/* <InfoCards /> */}
    </div>
  )
}
