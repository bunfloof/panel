'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { TableRow, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import {
  Edit,
  Trash2,
  Save,
  X,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react'
import { availableZones } from '@/config/subdomains'
import { getServerAllocations } from '@/api/server/network'
import { Allocation } from '@/api/server/getServer'
import { useServerStore } from '@/stores/serverStore'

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

interface SubdomainRowProps {
  subdomain: SubdomainObject
  onUpdate: (
    subdomain: SubdomainObject,
    data: { name: string; zone: string; ip: string; port: number }
  ) => Promise<void>
  onDelete: (subdomain: SubdomainObject) => Promise<void>
  isMobile?: boolean
}

export function SubdomainRow({
  subdomain,
  onUpdate,
  onDelete,
  isMobile = false,
}: SubdomainRowProps) {
  const { server } = useServerStore()
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(subdomain.selectedname)
  const [editZone, setEditZone] = useState(subdomain.selectedzone)
  const [editCustomDomain, setEditCustomDomain] = useState('')
  const [editAllocation, setEditAllocation] = useState(
    `${subdomain.selectedip}:${subdomain.selectedport}`
  )
  const [loading, setLoading] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [allocations, setAllocations] = useState<Allocation[]>([])
  const [loadingAllocations, setLoadingAllocations] = useState(false)

  // Check if this subdomain uses our domain or a custom domain
  const isOurDomain = (availableZones as readonly string[]).includes(
    subdomain.selectedzone
  )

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

  // Fetch allocations when editing starts
  useEffect(() => {
    if (isEditing && server?.uuid) {
      fetchAllocations()
    }
  }, [isEditing, server?.uuid, fetchAllocations])

  // Ensure current allocation is selected when allocations load
  useEffect(() => {
    if (allocations.length > 0 && isEditing) {
      const currentAllocation = `${subdomain.selectedip}:${subdomain.selectedport}`
      // Check if current allocation exists in the list
      const allocationExists = allocations.some(
        (alloc) => `${alloc.ip}:${alloc.port}` === currentAllocation
      )

      if (allocationExists) {
        setEditAllocation(currentAllocation)
      } else {
        // If current allocation doesn't exist, set to primary allocation
        const primaryAllocation = allocations.find((alloc) => alloc.isDefault)
        if (primaryAllocation) {
          setEditAllocation(`${primaryAllocation.ip}:${primaryAllocation.port}`)
        }
      }
    }
  }, [allocations, isEditing, subdomain.selectedip, subdomain.selectedport])

  const handleEdit = () => {
    if (isEditing) {
      // If already editing, cancel the edit
      handleCancel()
    } else {
      // Start editing
      if (isOurDomain) {
        setEditName(subdomain.selectedname)
        setEditZone(subdomain.selectedzone)
        setEditCustomDomain('')
      } else {
        // For custom domains, show the full domain if name is '@', otherwise show name.zone
        if (subdomain.selectedname === '@') {
          setEditCustomDomain(subdomain.selectedzone)
        } else {
          setEditCustomDomain(
            `${subdomain.selectedname}.${subdomain.selectedzone}`
          )
        }
        setEditName('')
        setEditZone('')
      }
      setEditAllocation(`${subdomain.selectedip}:${subdomain.selectedport}`)
      setIsEditing(true)
    }
  }

  const handleCancel = () => {
    if (isOurDomain) {
      setEditName(subdomain.selectedname)
      setEditZone(subdomain.selectedzone)
      setEditCustomDomain('')
    } else {
      // For custom domains, reset to the current domain display
      if (subdomain.selectedname === '@') {
        setEditCustomDomain(subdomain.selectedzone)
      } else {
        setEditCustomDomain(
          `${subdomain.selectedname}.${subdomain.selectedzone}`
        )
      }
      setEditName('')
      setEditZone('')
    }
    setEditAllocation(`${subdomain.selectedip}:${subdomain.selectedport}`)
    setIsEditing(false)
  }

  const handleSave = async () => {
    // Parse the allocation string
    const [ip, port] = editAllocation.split(':')

    let finalName: string
    let finalZone: string

    if (isOurDomain) {
      // For our domains, use the form values directly
      if (!editName.trim() || !editZone.trim() || !editAllocation.trim()) return
      finalName = editName.trim()
      finalZone = editZone.trim()
    } else {
      // For custom domains, parse the custom domain input
      if (!editCustomDomain.trim() || !editAllocation.trim()) return

      const domain = editCustomDomain.trim()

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

    try {
      setLoading(true)
      await onUpdate(subdomain, {
        name: finalName,
        zone: finalZone,
        ip,
        port: parseInt(port),
      })
      setIsEditing(false)
    } catch {
      // Error handling is done in parent component
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteClick = () => {
    setShowDeleteDialog(true)
  }

  const handleDeleteConfirm = async () => {
    try {
      setLoading(true)
      await onDelete(subdomain)
      // Only close dialog after successful deletion
      setShowDeleteDialog(false)
    } catch {
      // Error handling is done in parent component
      // Dialog stays open on error so user can try again
    } finally {
      setLoading(false)
    }
  }

  // Check if this is a CNAME record (web service)
  const isCNAME = subdomain.selectedrecordtype === 'CNAME'

  // Build the URL for CNAME records
  const subdomainUrl = isCNAME
    ? `https://${
        subdomain.selectedname === '@' ? '' : subdomain.selectedname + '.'
      }${subdomain.selectedzone}`
    : ''

  // Mobile Card Layout
  if (isMobile) {
    return (
      <>
        <div className="border rounded-lg bg-card relative">
          {/* Loading overlay */}
          {loading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded-lg">
              <Spinner size="md" className="text-white" />
            </div>
          )}

          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Badge variant="secondary" className="text-xs shrink-0">
                  {subdomain.selectedrecordtype}
                </Badge>
                <span className="text-xs text-muted-foreground truncate">
                  ({subdomain.selectedproxystatus} | {subdomain.selectedttl}{' '}
                  TTL)
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleEdit}
                disabled={loading}
                className="shrink-0"
              >
                {isEditing ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            </div>

            <div className="text-sm min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <div className="flex items-center gap-1">
                  {isCNAME ? (
                    <Link
                      href={subdomainUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-medium truncate cursor-pointer hover:text-foreground/80 transition-colors"
                      title={`Open ${subdomain.selectedname}.${subdomain.selectedzone}`}
                    >
                      <span className="truncate">
                        {subdomain.selectedname}.{subdomain.selectedzone}
                      </span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </Link>
                  ) : (
                    <span className="font-medium truncate">
                      {subdomain.selectedname}.{subdomain.selectedzone}
                    </span>
                  )}
                </div>
                <span className="text-muted-foreground shrink-0">
                  {' '}
                  points to{' '}
                </span>
                <span className="font-medium truncate">
                  {subdomain.selectedcontent}
                </span>
                <span className="text-muted-foreground shrink-0">
                  ({subdomain.selectedip}:{subdomain.selectedport})
                </span>
              </div>
            </div>
          </div>

          {isEditing && (
            <div className="border-t p-4 bg-muted/30 relative">
              {/* Loading overlay only on edit section */}
              {loading && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                  <Spinner size="md" className="text-white" />
                </div>
              )}

              <div className="space-y-3">
                {isOurDomain ? (
                  <>
                    <div>
                      <label className="text-sm font-medium">Name</label>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="subdomain name"
                        disabled={loading}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Zone</label>
                      <Select
                        value={editZone}
                        onValueChange={setEditZone}
                        disabled={loading}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select zone" />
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
                  </>
                ) : (
                  <div>
                    <label className="text-sm font-medium">Domain</label>
                    <Input
                      value={editCustomDomain}
                      onChange={(e) => setEditCustomDomain(e.target.value)}
                      placeholder="map.gcraft.com or gcraft.com"
                      disabled={loading}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Enter your full domain (e.g., map.gcraft.com) or root
                      domain (e.g., gcraft.com)
                    </p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium">
                    Server Allocation
                  </label>
                  <Select
                    value={editAllocation}
                    onValueChange={setEditAllocation}
                    disabled={loading || loadingAllocations}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          loadingAllocations
                            ? 'Loading...'
                            : 'Select allocation'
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
                <div className="flex justify-between">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDeleteClick}
                    disabled={loading}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCancel}
                      disabled={loading}
                    >
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSave}
                      disabled={
                        loading ||
                        !editAllocation.trim() ||
                        (isOurDomain
                          ? !editName.trim() || !editZone.trim()
                          : !editCustomDomain.trim())
                      }
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        <Dialog
          open={showDeleteDialog}
          onOpenChange={(open) => {
            // Prevent closing dialog while loading
            if (!loading) {
              setShowDeleteDialog(open)
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Subdomain</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete{' '}
                <span className="font-semibold">
                  {subdomain.selectedname}.{subdomain.selectedzone}
                </span>
                ? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteConfirm}
                disabled={loading}
              >
                {loading && <Spinner size="sm" className="mr-2" />}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  // Desktop Table Layout
  return (
    <>
      <TableRow className={isEditing ? 'bg-muted/30' : ''}>
        <TableCell className="w-16">
          <Badge variant="secondary">{subdomain.selectedrecordtype}</Badge>
        </TableCell>
        <TableCell className="min-w-0 max-w-[150px]">
          <div className="flex items-center gap-1">
            {isCNAME ? (
              <Link
                href={subdomainUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 truncate cursor-pointer hover:text-foreground/80 transition-colors"
                title={`Open ${subdomain.selectedname}.${subdomain.selectedzone}`}
              >
                <span className="truncate">{subdomain.selectedname}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </Link>
            ) : (
              <div className="truncate" title={subdomain.selectedname}>
                {subdomain.selectedname}
              </div>
            )}
          </div>
        </TableCell>
        <TableCell className="min-w-0 max-w-[150px]">
          <div className="truncate" title={subdomain.selectedzone}>
            {subdomain.selectedzone}
          </div>
        </TableCell>
        <TableCell className="min-w-0 max-w-[200px]">
          <div className="truncate" title={subdomain.selectedcontent}>
            {subdomain.selectedcontent}
          </div>
        </TableCell>
        <TableCell className="w-24">
          {subdomain.selectedip}:{subdomain.selectedport}
        </TableCell>
        <TableCell className="w-20">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleEdit}
            disabled={loading && !isEditing}
          >
            <Edit className="h-4 w-4" />
          </Button>
        </TableCell>
      </TableRow>

      {isEditing && (
        <TableRow className="bg-muted/30 border-t-0 bg-card">
          <TableCell colSpan={6} className="relative">
            {/* Loading overlay only on edit row */}
            {loading && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 rounded">
                <Spinner size="md" className="text-white" />
              </div>
            )}

            <div className="py-2 px-2">
              <div
                className={`grid gap-4 mb-4 ${
                  isOurDomain
                    ? 'grid-cols-1 md:grid-cols-3'
                    : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                {isOurDomain ? (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Name
                      </label>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="subdomain name"
                        disabled={loading}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Zone
                      </label>
                      <Select
                        value={editZone}
                        onValueChange={setEditZone}
                        disabled={loading}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select zone" />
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
                  </>
                ) : (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Domain
                    </label>
                    <Input
                      value={editCustomDomain}
                      onChange={(e) => setEditCustomDomain(e.target.value)}
                      placeholder="map.gcraft.com or gcraft.com"
                      disabled={loading}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Enter your full domain (e.g., map.gcraft.com) or root
                      domain (e.g., gcraft.com)
                    </p>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Server Allocation
                  </label>
                  <Select
                    value={editAllocation}
                    onValueChange={setEditAllocation}
                    disabled={loading || loadingAllocations}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          loadingAllocations
                            ? 'Loading...'
                            : 'Select allocation'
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
              </div>
              <div className="flex justify-between">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteClick}
                  disabled={loading}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancel}
                    disabled={loading}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={
                      loading ||
                      !editAllocation.trim() ||
                      (isOurDomain
                        ? !editName.trim() || !editZone.trim()
                        : !editCustomDomain.trim())
                    }
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save
                  </Button>
                </div>
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={showDeleteDialog}
        onOpenChange={(open) => {
          // Prevent closing dialog while loading
          if (!loading) {
            setShowDeleteDialog(open)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Subdomain</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{' '}
              <span className="font-semibold">
                {subdomain.selectedname}.{subdomain.selectedzone}
              </span>
              ? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={loading}
            >
              {loading && <Spinner size="sm" className="mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
