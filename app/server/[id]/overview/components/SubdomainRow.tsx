'use client'

import { useState } from 'react'
import { useSubdomainStore } from '@/stores/subdomainStore'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Copy, Save, X, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { availableZones } from '@/config/subdomains'
import useSWR, { mutate } from 'swr'
import getSubdomains from '@/api/v1/subdomains/getSubdomains'
import updateSubdomain from '@/api/v1/subdomains/updateSubdomain'

interface SubdomainObject {
  id: number
  server_uuid: string
  selectedname: string
  selectedzone: string
  selectedrecordtype: string
  selectedproxystatus: string
  selectedttl: string
  selectedip: string
  selectedcontent: string
  selectedport: number
  created_at: string
  updated_at: string
}

// SWR fetcher function
const subdomainsFetcher = async (key: string) => {
  const [token, serverUuid] = key.split('::')
  const response = await getSubdomains(token, serverUuid)
  if (response.success) {
    return response.subdomains
  }
  throw new Error('Failed to fetch subdomains')
}

export default function SubdomainRow() {
  const { subdomain: primarySubdomain, loading: subdomainLoading } =
    useSubdomainStore()
  const { server } = useServerStore()
  const { data: user } = useUserStore()
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editZone, setEditZone] = useState('')
  const [loading, setLoading] = useState(false)

  const token = user?.token
  const cacheKey = token && server?.uuid ? `${token}::${server.uuid}` : null

  // Fetch subdomains
  const { data: subdomains = [] } = useSWR(cacheKey, subdomainsFetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    onError: () => {
      // Silently fail - this is just for overview
    },
  })

  // Find the primary subdomain from the subdomains list
  const primarySubdomainData = subdomains.find((sub: SubdomainObject) => {
    if (!server?.allocations?.length) return false
    const defaultAllocation = server.allocations.find((a) => a.is_default)
    if (!defaultAllocation) return false

    return (
      sub.selectedip === defaultAllocation.ip &&
      sub.selectedport === defaultAllocation.port &&
      (sub.selectedrecordtype === 'A' || sub.selectedrecordtype === 'SRV')
    )
  })

  const currentSubdomain = primarySubdomainData
    ? `${primarySubdomainData.selectedname}.${primarySubdomainData.selectedzone}`
    : primarySubdomain

  const isSubdomainLoading = subdomainLoading

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const handleEdit = () => {
    if (!isEditing && primarySubdomainData) {
      setEditName(primarySubdomainData.selectedname)
      setEditZone(primarySubdomainData.selectedzone)
    }
    setIsEditing(!isEditing)
  }

  const handleCancel = () => {
    setIsEditing(false)
    setEditName('')
    setEditZone('')
  }

  const handleSave = async () => {
    if (
      !token ||
      !cacheKey ||
      !primarySubdomainData ||
      !server?.allocations?.length
    )
      return

    const defaultAllocation = server.allocations.find((a) => a.is_default)
    if (!defaultAllocation) return

    if (!editName.trim() || !editZone.trim()) return

    setLoading(true)
    try {
      const response = await updateSubdomain(token, {
        server_uuid: primarySubdomainData.server_uuid,
        old_record_type: primarySubdomainData.selectedrecordtype as
          | 'A'
          | 'SRV'
          | 'CNAME',
        old_name: primarySubdomainData.selectedname,
        old_zone: primarySubdomainData.selectedzone,
        name: editName.trim(),
        zone: editZone.trim(),
        ip: defaultAllocation.ip,
        port: defaultAllocation.port,
        record_type: primarySubdomainData.selectedrecordtype as
          | 'A'
          | 'SRV'
          | 'CNAME',
      })

      if (response.success) {
        toast.success(response.message)

        // Update cache
        mutate(cacheKey)

        setIsEditing(false)
      } else {
        toast.error('Failed to update subdomain')
      }
    } catch (error: unknown) {
      console.error('Error updating subdomain:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: string } } })?.response
              ?.data?.error || 'Failed to update subdomain'
          : 'Failed to update subdomain'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  if (!isEditing) {
    return (
      <tr className="border-b odd:bg-muted/20">
        <th className="p-4 text-left font-medium text-muted-foreground">
          Subdomain
        </th>
        <td className="px-4">
          {isSubdomainLoading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Loading subdomain… please wait
              </span>
            </div>
          ) : currentSubdomain ? (
            <div className="flex items-center gap-2 flex-wrap">
              <code className="px-2 py-1 bg-muted rounded text-sm font-mono break-all">
                {currentSubdomain}
              </code>
              <div className="flex items-center gap-1 flex-wrap">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copyToClipboard(currentSubdomain)}
                  className="h-8 w-8 p-0 shrink-0"
                >
                  <Copy className="h-3 w-3" />
                </Button>
                {primarySubdomainData && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleEdit}
                    className="h-8 px-2 shrink-0"
                  >
                    Edit
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">
              No primary subdomain configured
            </span>
          )}
        </td>
        <td className="p-4"></td>
      </tr>
    )
  }

  return (
    <>
      <tr className="border-b odd:bg-muted/20">
        <th className="p-4 text-left font-medium text-muted-foreground">
          Subdomain
        </th>
        <td className="px-4">
          <div className="flex items-center gap-2 flex-wrap">
            <code className="px-2 py-1 bg-muted rounded text-sm font-mono break-all">
              {currentSubdomain}
            </code>
            <div className="flex items-center gap-1 flex-wrap">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  currentSubdomain && copyToClipboard(currentSubdomain)
                }
                className="h-8 w-8 p-0 shrink-0"
              >
                <Copy className="h-3 w-3" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleEdit}
                className="h-8 px-2 shrink-0"
              >
                Close
              </Button>
            </div>
          </div>
        </td>
        <td className="p-4"></td>
      </tr>
      <tr className="border-b bg-muted/30">
        <td colSpan={3} className="p-0">
          <div className="p-4 relative overflow-x-auto">
            {loading && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                <Loader2 className="w-6 h-6 animate-spin text-white" />
              </div>
            )}
            <div className="space-y-3 min-w-[400px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium block mb-1">Name</label>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="subdomain name"
                    disabled={loading}
                    className="w-full bg-card"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Zone</label>
                  <Select
                    value={editZone}
                    onValueChange={setEditZone}
                    disabled={loading}
                  >
                    <SelectTrigger className="w-full bg-card">
                      <SelectValue placeholder="Select zone" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableZones.map((zone) => (
                        <SelectItem key={zone} value={zone}>
                          {zone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  disabled={loading}
                  className="min-w-[80px]"
                >
                  <X className="h-4 w-4 mr-1" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={loading || !editName.trim() || !editZone.trim()}
                  className="min-w-[80px]"
                >
                  {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                  <Save className="h-4 w-4 mr-1" />
                  Save
                </Button>
              </div>
            </div>
          </div>
        </td>
      </tr>
    </>
  )
}
