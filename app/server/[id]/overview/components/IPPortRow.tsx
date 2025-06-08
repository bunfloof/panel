'use client'

import { useServerStore } from '@/stores/serverStore'
import { Button } from '@/components/ui/button'
import { Copy } from 'lucide-react'
import { toast } from 'sonner'

export default function IPPortRow() {
  const { server } = useServerStore()

  const getPrimaryAllocation = () => {
    if (!server?.allocations?.length) return 'N/A'

    const defaultAllocation = server.allocations.find((a) => a.is_default)
    if (defaultAllocation) {
      return `${defaultAllocation.ip_alias || defaultAllocation.ip}:${
        defaultAllocation.port
      }`
    }

    // Fallback to first allocation if no default
    return `${server.allocations[0].ip}:${server.allocations[0].port}`
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const allocation = getPrimaryAllocation()

  return (
    <tr className="border-b even:bg-muted/20">
      <th className="p-4 text-left font-medium text-muted-foreground">
        IP:Port Address
      </th>
      <td className="px-4">
        <div className="flex items-center gap-2 flex-wrap">
          <code className="font-mono text-sm px-2 py-1 bg-muted rounded">
            {allocation}
          </code>
          {allocation !== 'N/A' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => copyToClipboard(allocation)}
              className="h-8 w-8 p-0 shrink-0"
            >
              <Copy className="h-3 w-3" />
            </Button>
          )}
        </div>
      </td>
      <td className="p-4"></td>
    </tr>
  )
}
