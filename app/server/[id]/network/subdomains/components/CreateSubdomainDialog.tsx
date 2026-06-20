'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Loader2, Info, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useServerStore } from '@/stores/serverStore'
import { useSubdomainStore } from '@/stores/subdomainStore'
import { getServerAllocations } from '@/api/server/network'
import { Allocation } from '@/api/server/getServer'
import { availableZones } from '@/config/subdomains'
import createSubdomain from '@/api/v1/subdomains/createSubdomain'
import { useUserStore } from '@/stores/userStore'
import { mutate } from 'swr'

interface CreateSubdomainDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type AllocationType = 'regular' | 'reverseproxy'
type DomainSource = 'our' | 'custom'

export function CreateSubdomainDialog({
  open,
  onOpenChange,
}: CreateSubdomainDialogProps) {
  const { server } = useServerStore()
  const { updateSubdomainIfPrimary } = useSubdomainStore()
  const { data: user } = useUserStore()

  // Step 1: Allocation type selection
  const [allocationType, setAllocationType] =
    useState<AllocationType>('regular')

  // Step 2: Domain source selection
  const [domainSource, setDomainSource] = useState<DomainSource>('our')

  // Form fields
  const [name, setName] = useState('')
  const [zone, setZone] = useState('')
  const [customDomain, setCustomDomain] = useState('')
  const [allocation, setAllocation] = useState('')

  const [loading, setLoading] = useState(false)
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [loadingAllocations, setLoadingAllocations] = useState(false)

  const token = user?.token
  const cacheKey = token && server?.uuid ? `${token}::${server.uuid}` : null

  const fetchAllocations = useCallback(async () => {
    if (!server?.uuid) return

    try {
      setLoadingAllocations(true)
      const data = await getServerAllocations(server.uuid)
      setAllocations(data)
    } catch (error) {
      console.error('Error fetching allocations:', error)
    } finally {
      setLoadingAllocations(false)
    }
  }, [server?.uuid])

  // Fetch server allocations when dialog opens
  useEffect(() => {
    if (open && server?.uuid) {
      fetchAllocations()
      // Set default zone to first available zone when dialog opens
      if (availableZones.length > 0) {
        setZone(availableZones[0])
      }
    }
  }, [open, server?.uuid, fetchAllocations])

  // Set default allocation when allocations are loaded
  useEffect(() => {
    if (allocations.length > 0 && !allocation) {
      const primaryAllocation = allocations.find((alloc) => alloc.isDefault)
      if (primaryAllocation) {
        setAllocation(`${primaryAllocation.ip}:${primaryAllocation.port}`)
      }
    }
  }, [allocations, allocation])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!server?.uuid || !token || !allocation.trim() || !cacheKey) return

    let finalName: string
    let finalZone: string
    let recordType: 'A' | 'SRV' | 'CNAME'

    // Parse the allocation string
    const [ip, port] = allocation.split(':')

    if (allocationType === 'regular') {
      // Regular subdomain (A or SRV record)
      if (domainSource === 'our') {
        // Using our domain
        if (!name.trim() || !zone.trim()) return
        finalName = name.trim()
        finalZone = zone.trim()
      } else {
        // Using custom domain - show placeholder guide
        toast.info(
          'Please configure your custom domain according to the instructions provided'
        )
        return
      }

      // Determine A vs SRV based on port (you can adjust this logic)
      recordType =
        parseInt(port) === 25565 || parseInt(port) === 19132 ? 'A' : 'SRV'
    } else {
      // Reverse proxy (CNAME record)
      recordType = 'CNAME'

      if (domainSource === 'our') {
        // Using our domain
        if (!name.trim() || !zone.trim()) return
        finalName = name.trim()
        finalZone = zone.trim()
      } else {
        // Using custom domain
        if (!customDomain.trim()) return

        const domain = customDomain.trim()

        // Check if it's just a root domain (no subdomain)
        if (!domain.includes('.') || domain.split('.').length === 2) {
          // It's a root domain like "gcraft.com"
          finalName = '@'
          finalZone = domain
        } else {
          // It's a subdomain like "map.gcraft.com"
          const parts = domain.split('.')
          finalName = parts[0]
          finalZone = parts.slice(1).join('.')
        }
      }
    }

    try {
      setLoading(true)

      const response = await createSubdomain(token, {
        server_uuid: server.uuid,
        name: finalName,
        zone: finalZone,
        ip,
        port: parseInt(port),
        record_type: recordType,
      })

      if (response.success) {
        toast.success(response.message || 'Subdomain created successfully')
        // Revalidate to get the actual data from server with proper ID
        mutate(cacheKey)

        // Update server store if this is a primary allocation subdomain
        // This will automatically become the displayed subdomain if it's for the primary allocation
        updateSubdomainIfPrimary(
          {
            ip,
            port: parseInt(port),
            domain: `${finalName}.${finalZone}`,
            recordType,
          },
          server?.allocations || []
        )

        handleOpenChange(false)
      } else {
        toast.error('Failed to create subdomain')
      }
    } catch (error: unknown) {
      console.error('Error creating subdomain:', error)
      const errorMessage =
        error instanceof Error
          ? error.message
          : typeof error === 'object' && error !== null && 'response' in error
          ? (error as { response?: { data?: { error?: string } } })?.response
              ?.data?.error || 'Failed to create subdomain'
          : 'Failed to create subdomain'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    // Prevent closing dialog while loading
    if (!loading) {
      onOpenChange(newOpen)
      if (!newOpen) {
        // Reset form when closing
        setAllocationType('regular')
        setDomainSource('our')
        setName('')
        setZone(availableZones[0] || '')
        setCustomDomain('')
        setAllocation('')
      }
    }
  }

  // Validation
  const isValid = () => {
    if (!allocation.trim()) return false

    if (allocationType === 'regular') {
      if (domainSource === 'our') {
        return name.trim() && zone.trim()
      } else {
        // Custom domain for regular - we'll show placeholder
        return false
      }
    } else {
      // Reverse proxy
      if (domainSource === 'our') {
        return name.trim() && zone.trim()
      } else {
        return customDomain.trim()
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[640px] max-h-[80vh] bg-card">
        <DialogHeader>
          <DialogTitle>Create Subdomain</DialogTitle>
          <DialogDescription>
            Create a new subdomain for your server.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Step 1: Allocation Type Selection */}
          <div className="space-y-3">
            <Label>What type of subdomain do you want to create?</Label>
            <RadioGroup
              value={allocationType}
              onValueChange={(value) =>
                setAllocationType(value as AllocationType)
              }
              className="grid grid-cols-1 gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="regular" id="regular" />
                <div className="grid gap-1.5 leading-none">
                  <Label
                    htmlFor="regular"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Regular Subdomain (A/SRV Record)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    For connecting to servers directly (Minecraft, game servers,
                    etc.)
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="reverseproxy" id="reverseproxy" />
                <div className="grid gap-1.5 leading-none">
                  <Label
                    htmlFor="reverseproxy"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Reverse Proxy (CNAME Record)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    For web services (Dynmap, Bluemap, websites, bots, etc.)
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          {/* Step 2: Domain Source Selection */}
          <div className="space-y-3">
            <Label>Choose your domain source</Label>
            <RadioGroup
              value={domainSource}
              onValueChange={(value) => setDomainSource(value as DomainSource)}
              className="grid grid-cols-1 gap-3"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="our" id="our" />
                <Label htmlFor="our" className="text-sm font-medium">
                  Use our domains
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="custom" id="custom" />
                <Label htmlFor="custom" className="text-sm font-medium">
                  Use your own domain
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Domain Configuration */}
          {domainSource === 'our' ? (
            <div className="grid grid-cols-5 gap-4">
              <div className="col-span-3 space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="subdomain"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  required
                />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="zone">Zone</Label>
                <Select value={zone} onValueChange={setZone} disabled={loading}>
                  <SelectTrigger>
                    <SelectValue placeholder="Zone" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableZones.map((zoneOption) => (
                      <SelectItem key={zoneOption} value={zoneOption}>
                        {zoneOption}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <>
              {allocationType === 'regular' ? (
                // Custom domain for regular subdomain - show placeholder guide
                <div className="space-y-3">
                  <div className="flex items-start gap-2 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-200 dark:border-yellow-800">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0" />
                    <div className="text-xs text-yellow-800 dark:text-yellow-200">
                      <p className="font-medium mb-2">
                        Custom Domain Setup Guide
                      </p>
                      <p className="mb-2">
                        To use your own domain for a regular subdomain:
                      </p>
                      <ol className="list-decimal list-inside space-y-1">
                        <li>blah blah blah</li>
                        <li>blah blah blah</li>
                        <li>blah blah blah</li>
                      </ol>
                    </div>
                  </div>
                </div>
              ) : (
                // Custom domain for reverse proxy
                <div className="space-y-2">
                  <Label htmlFor="customDomain">Domain</Label>
                  <Input
                    id="customDomain"
                    placeholder="map.gcraft.com or gcraft.com"
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    disabled={loading}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter your full domain (e.g., map.gcraft.com) or root domain
                    (e.g., gcraft.com)
                  </p>
                </div>
              )}
            </>
          )}

          {/* Server Allocation */}
          <div className="space-y-2">
            <Label htmlFor="allocation">Server Allocation</Label>
            <Select
              value={allocation}
              onValueChange={setAllocation}
              disabled={loading || loadingAllocations}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    loadingAllocations ? 'Loading...' : 'Select an allocation'
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {allocations.map((alloc) => (
                  <SelectItem
                    key={alloc.id}
                    value={`${alloc.ip}:${alloc.port}`}
                  >
                    {alloc.alias || alloc.ip}:{alloc.port}
                    {alloc.isDefault && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (Primary)
                      </span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Info for reverse proxy custom domains */}
          {allocationType === 'reverseproxy' && domainSource === 'custom' && (
            <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
              <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
              <div className="text-xs text-blue-800 dark:text-blue-200">
                <p className="font-medium mb-1">Custom Domain Notice</p>
                <p>
                  Make sure your custom domain is properly configured as a CNAME
                  to point to rp.foxomy.com for this to work.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || !isValid() || loadingAllocations}
            >
              {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create Subdomain
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
