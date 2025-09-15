'use client'

import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import RenameServerBox from './components/RenameServerBox'
import ReinstallServerBox from './components/ReinstallServerBox'
import { Skeleton } from '@/components/ui/skeleton'
import { CopyIcon, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export default function SettingsPage() {
  const { server, loading, error } = useServerStore()
  const { data: user } = useUserStore()
  const copyToClipboard = (text: string, message = 'Copied to clipboard') => {
    navigator.clipboard.writeText(text)
    toast.success(message)
  }

  if (loading) {
    return <SettingsSkeleton />
  }

  if (error || !server) {
    return (
      <div className="p-6 rounded-lg bg-destructive/10 border border-destructive/20">
        <h3 className="text-lg font-semibold mb-2 text-destructive">
          Failed to load server information
        </h3>
        <p className="text-destructive/90">{error || 'Server not found'}</p>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-8">
      <h1 className="text-3xl font-bold">Settings</h1>

      {/* SFTP Details Section */}
      <div className="space-y-2">
        <h2 className="text-xl font-medium flex flex-wrap items-baseline gap-2">
          SFTP Details
          <small className="text-muted-foreground font-normal flex flex-wrap items-center gap-x-2 min-w-0 shrink relative">
            <a
              href="https://filezilla-project.org/download.php?type=client"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground whitespace-nowrap inline-flex items-center gap-1"
            >
              FileZilla
              <ExternalLink size={12} className="opacity-80" />
            </a>
            <a
              href="https://winscp.net/eng/download.php"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground whitespace-nowrap inline-flex items-center gap-1"
            >
              WinSCP
              <ExternalLink size={12} className="opacity-80" />
            </a>
          </small>
        </h2>
        <div className="space-y-6 bg-primary-foreground p-4 rounded-lg border">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">
              Server Address
            </p>
            <div className="relative group">
              <input
                type="text"
                value={`sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`}
                readOnly
                onClick={() =>
                  copyToClipboard(
                    `sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`
                  )
                }
                className="w-full p-2 pr-8 bg-primary-foreground border rounded-md cursor-pointer hover:bg-muted/50 transition-colors"
              />
              <button
                onClick={() =>
                  copyToClipboard(
                    `sftp://${server.sftpDetails.ip}:${server.sftpDetails.port}`
                  )
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <CopyIcon size={16} />
              </button>
            </div>
            <p className="text-sm font-medium text-muted-foreground">
              Username
            </p>
            <div className="relative group">
              <input
                type="text"
                value={`${user?.username}.${server.id}`}
                readOnly
                onClick={() =>
                  copyToClipboard(`${user?.username}.${server.id}`)
                }
                className="w-full p-2 pr-8 bg-primary-foreground border rounded-md cursor-pointer hover:bg-muted/50 transition-colors"
              />
              <button
                onClick={() =>
                  copyToClipboard(`${user?.username}.${server.id}`)
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <CopyIcon size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground p-2 border-l-4 border-primary/70">
            <span>
              Your SFTP password is the same as the password you use to access
              this panel.
            </span>
            <a
              href={`sftp://${user?.username}.${server.id}@${server.sftpDetails.ip}:${server.sftpDetails.port}`}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 px-3 ml-4"
            >
              Launch SFTP
            </a>
          </div>
        </div>
      </div>

      {/* Debug Information Section */}
      <div className="space-y-2">
        <h2 className="text-xl font-medium">Debug Information</h2>
        <div className="space-y-4 bg-primary-foreground p-4 rounded-lg border">
          <div className="flex items-center justify-between text-sm">
            <p className="text-muted-foreground">Node</p>
            <code className="font-mono bg-muted p-1 px-2 rounded">
              {server.node}
            </code>
          </div>

          <div className="flex items-center justify-between text-sm">
            <p className="text-muted-foreground">Server ID</p>
            <div className="flex items-center gap-2">
              <code className="font-mono bg-muted p-1 px-2 rounded">
                {server.uuid}
              </code>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => copyToClipboard(server.uuid)}
              >
                <CopyIcon size={14} />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Server Management Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <RenameServerBox />
        <ReinstallServerBox />
      </div>
    </div>
  )
}

function SettingsSkeleton() {
  return (
    <div className="container mx-auto p-4 space-y-8">
      <Skeleton className="h-10 w-40" />

      <div className="space-y-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-32 w-full" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-24 w-full" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </div>
  )
}
