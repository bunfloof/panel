'use client'
import { useServerStore } from '@/stores/serverStore'
import { useSubdomainStore } from '@/stores/subdomainStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loader2, Globe, Copy } from 'lucide-react'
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Overview</h1>
        <p className="text-muted-foreground">
          Server information and quick access
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Server Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Server Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Server Name
              </label>
              <p className="text-lg font-semibold">
                {server?.name || 'Loading...'}
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Description
              </label>
              <p className="text-sm">
                {server?.description || 'No description available'}
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Node
              </label>
              <p className="text-sm">{server?.node || 'Unknown'}</p>
            </div>
          </CardContent>
        </Card>

        {/* Subdomain Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Primary Subdomain
            </CardTitle>
          </CardHeader>
          <CardContent>
            {subdomainLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading subdomain...
              </div>
            ) : subdomain ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs">
                    PRIMARY
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    Default allocation subdomain
                  </span>
                </div>
                <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                  <code className="flex-1 text-sm font-mono">{subdomain}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copyToClipboard(subdomain)}
                    className="h-8 w-8 p-0"
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  This subdomain points to your server's primary allocation and
                  can be used to connect to your server.
                </p>
              </div>
            ) : (
              <div className="text-center space-y-2 py-4">
                <p className="text-sm text-muted-foreground">
                  No primary subdomain configured
                </p>
                <p className="text-xs text-muted-foreground">
                  Create a subdomain for your primary allocation in the Network
                  → Subdomains section.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Additional server stats could go here */}
      {server?.limits && (
        <Card>
          <CardHeader>
            <CardTitle>Resource Limits</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Memory
              </label>
              <p className="text-lg font-semibold">{server.limits.memory} MB</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                CPU
              </label>
              <p className="text-lg font-semibold">{server.limits.cpu}%</p>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">
                Disk
              </label>
              <p className="text-lg font-semibold">{server.limits.disk} MB</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
