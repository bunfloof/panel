'use client'
import { useServerStore } from '@/stores/serverStore'
import { useSubdomainStore } from '@/stores/subdomainStore'
import { Badge } from '@/components/ui/badge'
import { Loader2, Globe, Copy, Play, Square, RotateCcw, Server } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function OverviewPage() {
  const { server } = useServerStore()
  const { subdomain, loading: subdomainLoading } = useSubdomainStore()

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  return (
    <div className="container mx-auto p-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Overview</h1>
        <p className="text-muted-foreground">
          Server information and control panel
        </p>
      </div>

      <div className="bg-white dark:bg-card rounded-lg border shadow-sm overflow-hidden">
        <table className="w-full">
          <tbody>
            {/* Title Row with Server Controls */}
            <tr className="bg-muted/50 border-b">
              <th className="p-4 text-left">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                    <Server className="h-4 w-4 text-white" />
                  </div>
                  <span className="font-semibold">Server Controls</span>
                </div>
              </th>
              <td className="p-4" colSpan={2}>
                <div className="flex gap-2">
                  <Button size="sm" className="bg-green-600 hover:bg-green-700" disabled>
                    <Play className="w-4 h-4 mr-1" />
                    Start
                  </Button>
                  <Button size="sm" variant="destructive">
                    <Square className="w-4 h-4 mr-1" />
                    Stop
                  </Button>
                  <Button size="sm" variant="outline">
                    <RotateCcw className="w-4 h-4 mr-1" />
                    Restart
                  </Button>
                </div>
              </td>
            </tr>

            {/* Server Name */}
            <tr className="border-b odd:bg-muted/20">
              <th className="p-4 text-left font-medium text-muted-foreground w-1/4">
                Server Name
              </th>
              <td className="p-4 font-semibold">
                {server?.name || 'Loading...'}
              </td>
              <td className="p-4 w-8"></td>
            </tr>

            {/* Description */}
            <tr className="border-b even:bg-muted/20">
              <th className="p-4 text-left font-medium text-muted-foreground">
                Description
              </th>
              <td className="p-4">
                {server?.description || 'No description available'}
              </td>
              <td className="p-4"></td>
            </tr>

            {/* Status */}
            <tr className="border-b odd:bg-muted/20">
              <th className="p-4 text-left font-medium text-muted-foreground">
                Status
              </th>
              <td className="p-4">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                    Online
                  </Badge>
                  <span className="text-sm text-muted-foreground">Ready to accept connections</span>
                </div>
              </td>
              <td className="p-4"></td>
            </tr>

            {/* Node */}
            <tr className="border-b even:bg-muted/20">
              <th className="p-4 text-left font-medium text-muted-foreground">
                Node
              </th>
              <td className="p-4">
                {server?.node || 'Unknown'}
              </td>
              <td className="p-4"></td>
            </tr>

            {/* Primary Subdomain */}
            <tr className="border-b odd:bg-muted/20">
              <th className="p-4 text-left font-medium text-muted-foreground">
                Primary Subdomain
              </th>
              <td className="p-4">
                {subdomainLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading subdomain...
                  </div>
                ) : subdomain ? (
                  <div className="flex items-center gap-2">
                    <code className="px-2 py-1 bg-muted rounded text-sm font-mono">
                      {subdomain}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(subdomain)}
                      className="h-8 w-8 p-0"
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Badge variant="outline" className="text-xs">
                      PRIMARY
                    </Badge>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No primary subdomain configured
                  </span>
                )}
              </td>
              <td className="p-4"></td>
            </tr>

            {/* Resource Limits Section */}
            {server?.limits && (
              <>
                <tr className="border-b even:bg-muted/20">
                  <th className="p-4 text-left font-medium text-muted-foreground">
                    Memory Limit
                  </th>
                  <td className="p-4 font-semibold">
                    {server.limits.memory} MB
                  </td>
                  <td className="p-4"></td>
                </tr>

                <tr className="border-b odd:bg-muted/20">
                  <th className="p-4 text-left font-medium text-muted-foreground">
                    CPU Limit
                  </th>
                  <td className="p-4 font-semibold">
                    {server.limits.cpu}%
                  </td>
                  <td className="p-4"></td>
                </tr>

                <tr className="border-b even:bg-muted/20">
                  <th className="p-4 text-left font-medium text-muted-foreground">
                    Disk Limit
                  </th>
                  <td className="p-4 font-semibold">
                    {server.limits.disk} MB
                  </td>
                  <td className="p-4"></td>
                </tr>
              </>
            )}

            {/* Action Row */}
            <tr className="border-b odd:bg-muted/20">
              <th className="p-4"></th>
              <td className="p-4">
                <Button className="w-full" size="lg">
                  Save Configuration
                </Button>
              </td>
              <td className="p-4"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
