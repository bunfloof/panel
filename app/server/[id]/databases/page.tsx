'use client'

import { useCallback, useEffect, useState } from 'react'
import { getServerDatabases } from '@/api/server/databases'
import { useServerStore } from '@/stores/serverStore'
import { toast } from 'sonner'
import { Spinner } from '@/components/ui/spinner'
import { DatabaseRow } from './components/DatabaseRow'
import { CreateDatabaseButton } from './components/CreateDatabaseButton'
import { ServerDatabase } from '@/api/server/databases/types'

export default function DatabasesPage() {
  const [databases, setDatabases] = useState<ServerDatabase[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { server } = useServerStore()

  const fetchDatabases = useCallback(async () => {
    if (!server) return

    try {
      setIsLoading(true)
      const data = await getServerDatabases(server.uuid)
      setDatabases(data)
    } catch (error) {
      console.error(error)
      toast.error('Failed to load databases')
    } finally {
      setIsLoading(false)
    }
  }, [server])

  useEffect(() => {
    if (server) {
      console.log('Fetching databases for server:', server.uuid)
      fetchDatabases()
    }
  }, [server, fetchDatabases])

  const handleUpdateDatabase = useCallback((database: ServerDatabase) => {
    setDatabases((current) =>
      current.map((db) => (db.id === database.id ? database : db))
    )
  }, [])

  const handleDeleteDatabase = useCallback((databaseId: string) => {
    setDatabases((current) => current.filter((db) => db.id !== databaseId))
  }, [])

  const handleAddDatabase = useCallback((database: ServerDatabase) => {
    setDatabases((current) => [...current, database])
  }, [])

  // Default to 0 if server is null or featureLimits is undefined
  const databaseLimit = server?.featureLimits?.databases || 0

  if (!server) {
    return (
      <div className="flex justify-center items-center h-32">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-8">
      <h1 className="text-3xl font-bold mb-4">SQL Databases</h1>
      {isLoading ? (
        <div className="flex justify-center items-center h-32">
          <Spinner size="lg" />
        </div>
      ) : (
        <>
          {databases.length > 0 ? (
            <div className="space-y-2">
              {databases.map((database) => (
                <DatabaseRow
                  key={database.id}
                  database={database}
                  onDatabaseUpdate={handleUpdateDatabase}
                  onDatabaseDelete={handleDeleteDatabase}
                />
              ))}
            </div>
          ) : (
            <div className="bg-card/50 border rounded-lg p-8 text-center">
              <p className="text-muted-foreground">
                {databaseLimit > 0
                  ? 'No databases have been created for this server yet.'
                  : 'Databases cannot be created for this server.'}
              </p>
            </div>
          )}

          {databaseLimit === 0 && (
            <p className="text-center text-sm text-muted-foreground mt-4">
              Databases cannot be created for this server because the database
              limit is set to 0.
            </p>
          )}

          <div className="mt-6 sm:flex items-center justify-end">
            {databaseLimit > 0 && databases.length > 0 && (
              <p className="text-sm text-muted-foreground mb-4 sm:mr-6 sm:mb-0">
                {databases.length} of {databaseLimit} databases have been
                allocated to this server.
              </p>
            )}
            {databaseLimit > 0 && databases.length < databaseLimit && (
              <CreateDatabaseButton onDatabaseCreate={handleAddDatabase} />
            )}
          </div>
        </>
      )}
    </div>
  )
}
