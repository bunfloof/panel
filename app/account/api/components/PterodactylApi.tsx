'use client'

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Loader2, Key, Trash2, AlertCircle, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiKey } from '@/api/account/getApiKeys'
import getApiKeys from '@/api/account/getApiKeys'
import createApiKey from '@/api/account/createApiKey'
import deleteApiKey from '@/api/account/deleteApiKey'
import { httpErrorToHuman } from '@/api/http'

export default function PterodactylApi() {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [deleteIdentifier, setDeleteIdentifier] = useState('')
  const [newApiKey, setNewApiKey] = useState('')
  const [values, setValues] = useState({
    description: '',
    allowedIps: '',
  })
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    loadApiKeys()
  }, [])

  const loadApiKeys = async () => {
    try {
      setLoading(true)
      const apiKeys = await getApiKeys()
      setKeys(apiKeys)
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setValues({
      ...values,
      [e.target.name]: e.target.value,
    })
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!values.description) {
      return toast.error('Description is required')
    }

    setIsCreating(true)

    try {
      const newKey = await createApiKey(values.description, values.allowedIps)
      setKeys((prev) => [...prev, newKey])
      setNewApiKey(newKey.secretToken)
      setValues({ description: '', allowedIps: '' })
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setIsCreating(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteIdentifier) return

    setLoading(true)

    try {
      await deleteApiKey(deleteIdentifier)
      setKeys((prev) =>
        prev.filter((key) => key.identifier !== deleteIdentifier)
      )
      toast.success('API key deleted successfully')
    } catch (error) {
      toast.error(httpErrorToHuman(error))
    } finally {
      setLoading(false)
      setDeleteIdentifier('')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  }

  return (
    <div className="container mx-auto">
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Create API Key</CardTitle>
            <CardDescription>
              Create a new API key to interact with the API programmatically
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  name="description"
                  value={values.description}
                  onChange={handleChange}
                  placeholder="My API Key"
                  disabled={isCreating}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  A name to help you identify this key
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="allowedIps">Allowed IPs (Optional)</Label>
                <Textarea
                  id="allowedIps"
                  name="allowedIps"
                  value={values.allowedIps}
                  onChange={handleChange}
                  placeholder="127.0.0.1&#10;192.168.1.1"
                  disabled={isCreating}
                  rows={4}
                />
                <p className="text-xs text-muted-foreground">
                  Enter one IP address per line. Leave empty to allow all IPs.
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={isCreating || !values.description}
                >
                  {isCreating && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create API Key
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>API Keys</CardTitle>
            <CardDescription>Manage your existing API keys</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : keys.length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center text-muted-foreground">
                <Key className="mb-2 h-10 w-10" />
                <p>No API keys found</p>
              </div>
            ) : (
              <div className="space-y-4">
                {keys.map((key) => (
                  <div
                    key={key.identifier}
                    className="flex items-center gap-3 rounded-md border bg-muted/30 p-3"
                  >
                    <Key className="h-5 w-5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-medium">{key.description}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        ID: {key.identifier}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Last used:{' '}
                        {key.lastUsedAt
                          ? format(key.lastUsedAt, 'MMM d, yyyy HH:mm')
                          : 'Never'}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setDeleteIdentifier(key.identifier)}
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* API Key Created Dialog */}
      <Dialog open={!!newApiKey} onOpenChange={() => setNewApiKey('')}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>API Key Created</DialogTitle>
            <DialogDescription>
              Please save this API key securely. It will not be shown again.
            </DialogDescription>
          </DialogHeader>

          <div className="mb-4 rounded-md border border-destructive bg-destructive/10 p-3 text-destructive">
            <div className="flex gap-2">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium">Important</p>
                <p className="text-sm">
                  This API key will only be displayed once and cannot be
                  retrieved later.
                </p>
              </div>
            </div>
          </div>

          <div className="relative rounded-md bg-muted p-3">
            <div className="font-mono text-sm break-all pr-8">{newApiKey}</div>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2"
              onClick={() => copyToClipboard(newApiKey)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>

          <DialogFooter>
            <Button onClick={() => setNewApiKey('')}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteIdentifier}
        onOpenChange={() => setDeleteIdentifier('')}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete API Key</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this API key? This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="font-mono text-sm bg-muted p-2 rounded">
            {deleteIdentifier}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteIdentifier('')}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
