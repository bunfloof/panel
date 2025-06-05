'use client'

import { useState, useEffect } from 'react'
import { Subuser } from '@/api/server/users/getServerSubusers'
import { getServerSubusers } from '@/api/server/users'
import { useUserStore } from '@/stores/userStore'
import { Spinner } from '@/components/ui/spinner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { SubuserRow } from './SubuserRow'
import { SubuserPermissionsModal } from './SubuserPermissionsModal'
import { httpErrorToHuman } from '@/api/http'

interface SubuserSelection {
  user_uuid: string
  permissions: string[]
  draegon_permissions: string[]
}

interface SubuserSelectorProps {
  mainServerUuid: string
  disabled?: boolean
  onChange: (selections: SubuserSelection[]) => void
}

export function SubuserSelector({
  mainServerUuid,
  disabled,
  onChange,
}: SubuserSelectorProps) {
  const { data: currentUser } = useUserStore()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)
  const [subusers, setSubusers] = useState<Subuser[]>([])
  const [currentUserPermissions, setCurrentUserPermissions] = useState<
    string[]
  >([])
  const [selectedSubusers, setSelectedSubusers] = useState<Set<string>>(
    new Set()
  )
  const [subuserPermissions, setSubuserPermissions] = useState<
    Map<string, SubuserSelection>
  >(new Map())
  const [modalOpen, setModalOpen] = useState(false)
  const [modalSubuser, setModalSubuser] = useState<Subuser | null>(null)

  // Fetch subusers from main server
  useEffect(() => {
    const fetchSubusers = async () => {
      try {
        setLoading(true)
        setError(null)
        const data = await getServerSubusers(mainServerUuid)
        setSubusers(data)

        // Find current user's permissions from the fetched subusers
        if (currentUser) {
          const currentUserSubuser = data.find((subuser) => {
            // Try UUID match first (most reliable)
            if (currentUser.uuid && subuser.uuid) {
              return currentUser.uuid === subuser.uuid
            }
            // If UUID doesn't match, try email
            if (currentUser.email && subuser.email) {
              return (
                currentUser.email.toLowerCase() === subuser.email.toLowerCase()
              )
            }
            // As a last resort, try username
            if (currentUser.username && subuser.username) {
              return (
                currentUser.username.toLowerCase() ===
                subuser.username.toLowerCase()
              )
            }
            return false
          })

          if (currentUserSubuser) {
            setCurrentUserPermissions(currentUserSubuser.permissions)
          } else {
            // If current user is not found in subusers, they might be the server owner with all permissions
            // In this case, we don't restrict permissions
            console.log(
              'Current user not found in subusers - assuming full permissions'
            )
            setCurrentUserPermissions([])
          }
        }
      } catch (err) {
        console.error('Failed to fetch subusers:', err)

        // Check if it's an authorization error (401/403) or server error (5xx) and hide the component
        if (
          err &&
          typeof err === 'object' &&
          'response' in err &&
          err.response &&
          typeof err.response === 'object' &&
          'status' in err.response
        ) {
          const status = (err.response as { status: number }).status
          console.log('Subuser fetch error status:', status)

          if (status === 403) {
            setHidden(true)
            return
          }
        }

        setError(httpErrorToHuman(err))
      } finally {
        setLoading(false)
      }
    }

    if (mainServerUuid) {
      fetchSubusers()
    }
  }, [mainServerUuid, currentUser])

  // Update parent component when selections change
  useEffect(() => {
    const selections = Array.from(subuserPermissions.values())
    onChange(selections)
  }, [subuserPermissions, onChange])

  const handleToggleSubuser = (subuser: Subuser, selected: boolean) => {
    if (disabled) return

    const newSelected = new Set(selectedSubusers)
    const newPermissions = new Map(subuserPermissions)

    if (selected) {
      newSelected.add(subuser.uuid)
      // Initialize with the subuser's current permissions (don't filter here - filtering happens in modal)
      newPermissions.set(subuser.uuid, {
        user_uuid: subuser.uuid,
        permissions: subuser.permissions, // Keep all original permissions
        draegon_permissions: [], // Always empty for create server flow
      })
    } else {
      newSelected.delete(subuser.uuid)
      newPermissions.delete(subuser.uuid)
    }

    setSelectedSubusers(newSelected)
    setSubuserPermissions(newPermissions)
  }

  const handleManagePermissions = (subuser: Subuser) => {
    setModalSubuser(subuser)
    setModalOpen(true)
  }

  const handleSavePermissions = (permissions: string[]) => {
    if (!modalSubuser) return

    const newPermissions = new Map(subuserPermissions)
    newPermissions.set(modalSubuser.uuid, {
      user_uuid: modalSubuser.uuid,
      permissions,
      draegon_permissions: [], // Always empty for create server flow
    })
    setSubuserPermissions(newPermissions)
  }

  // Hide the component if we got a 503 error
  if (hidden) {
    return null
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-medium">Users</h2>
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-medium">Users</h2>
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  const selectedCount = selectedSubusers.size
  const isCurrentUserRestricted = currentUserPermissions.length > 0

  // Filter out the current user from the display list
  const filteredSubusers = subusers.filter((subuser) => {
    // Filter out the current user - they don't need to select themselves
    if (!currentUser) return true

    // Try UUID match first (most reliable)
    if (currentUser.uuid && subuser.uuid) {
      return currentUser.uuid !== subuser.uuid
    }
    // If UUID doesn't match, try email
    if (currentUser.email && subuser.email) {
      return currentUser.email.toLowerCase() !== subuser.email.toLowerCase()
    }
    // As a last resort, try username
    if (currentUser.username && subuser.username) {
      return (
        currentUser.username.toLowerCase() !== subuser.username.toLowerCase()
      )
    }
    return true
  })

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-medium">Users</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Select users from an existing server in this project to invite to the
          new server.
          {selectedCount > 0 && ` (${selectedCount} selected)`}
          {isCurrentUserRestricted && (
            <span className="block text-amber-600 mt-1">
              ⚠️ You can only grant permissions that you currently have.
            </span>
          )}
        </p>
      </div>

      {filteredSubusers.length === 0 ? (
        <div className="border rounded-lg p-8 text-center">
          <p className="text-muted-foreground">
            No other users available from existing servers in this project.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredSubusers.map((subuser) => {
            const isSelected = selectedSubusers.has(subuser.uuid)
            const userPerms = subuserPermissions.get(subuser.uuid)
            const hasPermissions =
              (userPerms?.permissions?.length || 0) > 0 ||
              (userPerms?.draegon_permissions?.length || 0) > 0

            return (
              <SubuserRow
                key={subuser.uuid}
                subuser={subuser}
                isSelected={isSelected}
                hasPermissions={hasPermissions}
                selectedPermissions={
                  isSelected ? userPerms?.permissions : undefined
                }
                currentUserPermissions={currentUserPermissions}
                onToggleSelect={(selected) =>
                  handleToggleSubuser(subuser, selected)
                }
                onManagePermissions={() => handleManagePermissions(subuser)}
              />
            )
          })}
        </div>
      )}

      {modalSubuser && (
        <SubuserPermissionsModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false)
            setModalSubuser(null)
          }}
          subuser={modalSubuser}
          permissions={
            subuserPermissions.get(modalSubuser.uuid)?.permissions || []
          }
          draegonPermissions={
            subuserPermissions.get(modalSubuser.uuid)?.draegon_permissions || []
          }
          onSave={handleSavePermissions}
          showProjectPermissions={false}
          currentUserPermissions={currentUserPermissions}
        />
      )}
    </div>
  )
}
