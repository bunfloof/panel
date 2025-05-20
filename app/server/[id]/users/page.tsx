'use client'

import { useEffect, useState } from 'react'
import { useServerStore } from '@/stores/serverStore'
import { useSubusersStore } from '@/stores/subusersStore'
import { useUserStore } from '@/stores/userStore'
import { getServerSubusers } from '@/api/server/users'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'
import { UserRow } from './components/UserRow'
import { AddSubuserButton } from './components/AddSubuserButton'

export default function UsersPage() {
  const { server } = useServerStore()
  const { subusers, setSubusers } = useSubusersStore()
  const { data: currentUser, fetchUserData } = useUserStore()
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Make sure user data is loaded
  useEffect(() => {
    if (!currentUser) {
      console.log('Fetching user data on users page')
      fetchUserData().catch((err) =>
        console.error('Failed to load user data:', err)
      )
    }
  }, [currentUser, fetchUserData])

  useEffect(() => {
    if (!server) return

    const fetchSubusers = async () => {
      try {
        setIsLoading(true)
        const data = await getServerSubusers(server.uuid)
        setSubusers(data)
      } catch (error) {
        console.error('Failed to fetch subusers:', error)
        setError('Failed to load users. Please try again later.')
      } finally {
        setIsLoading(false)
      }
    }

    fetchSubusers()
  }, [server, setSubusers])

  // Loading state - wait for both user data and subusers
  if (isLoading || !currentUser) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex justify-center items-center h-64">
          <Spinner size="lg" />
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-8">
      <h1 className="text-3xl font-bold mb-4">Users</h1>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {subusers.length === 0 ? (
          <div className="bg-card border rounded-lg p-8 text-center">
            <p className="text-muted-foreground">
              No users have been added to this server yet.
            </p>
          </div>
        ) : (
          subusers.map((subuser) => (
            <UserRow
              key={subuser.uuid}
              subuser={subuser}
              currentUser={currentUser}
            />
          ))
        )}
      </div>

      <div className="mt-6 sm:flex items-center justify-end">
        <AddSubuserButton />
      </div>
    </div>
  )
}
