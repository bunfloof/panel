'use client'

import { useState } from 'react'
import { ServerDatabase } from '@/api/server/databases/types'
import { deleteServerDatabase } from '@/api/server/databases'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Eye, Trash, Database, Copy } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RotatePasswordButton } from './RotatePasswordButton'
import { useServerStore } from '@/stores/serverStore'

interface DatabaseRowProps {
  database: ServerDatabase
  onDatabaseUpdate: (database: ServerDatabase) => void
  onDatabaseDelete: (databaseId: string) => void
}

export function DatabaseRow({
  database,
  onDatabaseUpdate,
  onDatabaseDelete,
}: DatabaseRowProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showDetailsDialog, setShowDetailsDialog] = useState(false)
  const [confirmName, setConfirmName] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const { server } = useServerStore()

  const jdbcConnectionString = `jdbc:mysql://${database.username}${
    database.password ? `:${encodeURIComponent(database.password)}` : ''
  }@${database.connectionString}/${database.name}`

  const handleDelete = async () => {
    if (!server) return

    setIsDeleting(true)
    try {
      await deleteServerDatabase(server.uuid, database.id)
      toast.success('Database deleted successfully')
      onDatabaseDelete(database.id)
    } catch (error) {
      console.error(error)
      toast.error('Failed to delete database')
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const copyToClipboard = (
    text: string,
    description = 'Copied to clipboard'
  ) => {
    navigator.clipboard.writeText(text)
    toast.success(description)
  }

  const isDeleteAllowed =
    confirmName === database.name ||
    confirmName === database.name.split('_', 2)[1]

  const deleteDisabled = !isDeleteAllowed || isDeleting || !server

  return (
    <>
      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm database deletion</DialogTitle>
            <DialogDescription>
              Deleting a database is a permanent action, it cannot be undone.
              This will permanently delete the <strong>{database.name}</strong>{' '}
              database and remove all associated data.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4">
            <Label htmlFor="confirm_name">Confirm Database Name</Label>
            <Input
              id="confirm_name"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder="Enter the database name to confirm"
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Enter the database name to confirm deletion.
            </p>
          </div>

          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteDisabled}
            >
              {isDeleting ? 'Deleting...' : 'Delete Database'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Database Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Database connection details</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div>
              <Label>Endpoint</Label>
              <div className="flex mt-1">
                <Input
                  value={database.connectionString}
                  readOnly
                  className="flex-1"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-2"
                  onClick={() => copyToClipboard(database.connectionString)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <Label>Connections from</Label>
              <Input value={database.allowConnectionsFrom} readOnly />
            </div>

            <div>
              <Label>Username</Label>
              <div className="flex mt-1">
                <Input value={database.username} readOnly className="flex-1" />
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-2"
                  onClick={() => copyToClipboard(database.username)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {database.password && (
              <div>
                <Label>Password</Label>
                <div className="flex mt-1">
                  <Input
                    type="text"
                    value={database.password}
                    readOnly
                    className="flex-1"
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="ml-2"
                    onClick={() =>
                      copyToClipboard(
                        database.password || '',
                        'Password copied to clipboard'
                      )
                    }
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            <div>
              <Label>JDBC Connection String</Label>
              <div className="flex mt-1">
                <Input
                  value={jdbcConnectionString}
                  readOnly
                  className="flex-1"
                />
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-2"
                  onClick={() =>
                    copyToClipboard(
                      jdbcConnectionString,
                      'JDBC connection string copied to clipboard'
                    )
                  }
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <RotatePasswordButton
              databaseId={database.id}
              onUpdate={onDatabaseUpdate}
            />
            <Button
              variant="outline"
              onClick={() => setShowDetailsDialog(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Database Row UI */}
      <div className="bg-card border rounded-md p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Database className="text-muted-foreground h-5 w-5 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center">
                <span
                  className="font-medium cursor-pointer truncate whitespace-nowrap overflow-hidden"
                  onClick={() => copyToClipboard(database.name)}
                  title={database.name}
                >
                  {database.name}
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-6 text-sm text-muted-foreground">
            <div className="min-w-32 text-center overflow-hidden">
              <span
                className="cursor-pointer truncate whitespace-nowrap overflow-hidden inline-block max-w-full"
                onClick={() => copyToClipboard(database.connectionString)}
                title={database.connectionString}
              >
                {database.connectionString}
              </span>
              <p className="text-xs text-muted-foreground uppercase mt-1">
                Endpoint
              </p>
            </div>

            <div className="min-w-32 text-center">
              <span
                title={database.allowConnectionsFrom}
                className="truncate whitespace-nowrap overflow-hidden inline-block max-w-full"
              >
                {database.allowConnectionsFrom}
              </span>
              <p className="text-xs text-muted-foreground uppercase mt-1">
                Connections from
              </p>
            </div>

            <div className="min-w-32 text-center overflow-hidden">
              <span
                className="cursor-pointer truncate whitespace-nowrap overflow-hidden inline-block max-w-full"
                onClick={() => copyToClipboard(database.username)}
                title={database.username}
              >
                {database.username}
              </span>
              <p className="text-xs text-muted-foreground uppercase mt-1">
                Username
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDetailsDialog(true)}
            >
              <Eye className="h-4 w-4 mr-1" />
              <span className="hidden sm:inline">Details</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
              disabled={!server}
            >
              <Trash className="h-4 w-4 mr-1 text-destructive" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
