'use client'

import { useParams, useRouter } from 'next/navigation'
import { useState, useEffect, useMemo } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createOrUpdateSubuser, getServerSubusers } from '@/api/server/users'
import {
  getDraegonPermissions,
  updateDraegonPermissions,
} from '@/api/v1/client/servers/draegonPermissions'
import getServer from '@/api/v1/application/getServer'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { useSubusersStore } from '@/stores/subusersStore'
import { toast } from 'sonner'
import { SubuserPermission, permissionCategories } from '@/types/permission'
import {
  DraegonPermission,
  draegonPermissionDescriptions,
} from '@/types/draegonPermission'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { Subuser } from '@/api/server/users/getServerSubusers'

// Local interface for server details
interface ServerDetailsResponse {
  object: 'server'
  attributes: {
    id: number
    external_id: string
    uuid: string
    identifier: string
    name: string
    description: string
    status: string | null
    suspended: boolean
    limits?: unknown
    feature_limits?: unknown
    user?: number
    node?: number
    allocation?: number
    nest?: number
    egg?: number
    container?: unknown
    updated_at?: string
    created_at?: string
  }
}

const formSchema = z.object({
  email: z
    .string()
    .email('Please enter a valid email address')
    .max(191, 'Email must be less than 191 characters'),
  permissions: z.array(z.string()),
  draegonPermissions: z.array(z.string()),
})

type FormValues = z.infer<typeof formSchema>

export default function EditUserPage() {
  const params = useParams()
  const router = useRouter()
  const { server, permissions } = useServerStore()
  const { data: user, isAdmin } = useUserStore()
  const { subusers, appendSubuser, updateSubuser } = useSubusersStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [subuser, setSubuser] = useState<Subuser | null>(null)
  const [existingDraegonPermissions, setExistingDraegonPermissions] = useState<
    DraegonPermission[]
  >([])
  const [serverDetails, setServerDetails] =
    useState<ServerDetailsResponse | null>(null)

  const serverId = params?.id as string
  const userId = params?.uuid as string
  const isNewUser = userId === 'new'

  // Check for both isAdmin and rootAdmin for backward compatibility
  const effectiveIsAdmin = isAdmin || user?.rootAdmin === true

  // Check if this is a subserver (subservers shouldn't have project management permissions)
  // Use external_id from server details, not the local server id
  // Hide project permissions if external_id is blank/empty or contains 'sub'
  const isSubserver =
    !serverDetails?.attributes?.external_id ||
    serverDetails.attributes.external_id.trim() === '' ||
    serverDetails.attributes.external_id.includes('sub')

  // Fetch server details to determine if it's a subserver
  useEffect(() => {
    const fetchServerDetails = async () => {
      if (!user?.token || !server?.internalId) return

      try {
        // Use the internalId from the server store
        const serverData = await getServer(
          user.token,
          parseInt(String(server.internalId))
        )
        setServerDetails(serverData)
      } catch (err) {
        console.error('Failed to fetch server details:', err)
        // Continue without server details - will default to showing project permissions
      }
    }

    fetchServerDetails()
  }, [server, user])

  useEffect(() => {
    const loadSubuser = async () => {
      if (isNewUser) {
        setIsLoading(false)
        return
      }

      try {
        // If subusers are already loaded, find the user
        let foundSubuser = subusers.find((s) => s.uuid === userId)

        // If not found and we have a server, fetch all subusers
        if (!foundSubuser && server) {
          const allSubusers = await getServerSubusers(server.uuid)
          foundSubuser = allSubusers.find((s) => s.uuid === userId)
        }

        if (foundSubuser) {
          setSubuser(foundSubuser)

          // Load draegon permissions if user exists and we have a token
          // Skip draegon permissions for subservers
          if (user?.token && server && !isSubserver) {
            try {
              const draegonPerms = await getDraegonPermissions(
                user.token,
                server.uuid,
                foundSubuser.uuid
              )
              setExistingDraegonPermissions(draegonPerms.permissions)
            } catch (err) {
              console.error('Failed to load draegon permissions:', err)
              // Continue without draegon permissions
            }
          }
        } else {
          setError('User not found')
        }
      } catch (err) {
        console.error('Failed to load subuser:', err)
        setError('Failed to load user details')
      } finally {
        setIsLoading(false)
      }
    }

    loadSubuser()
  }, [userId, isNewUser, subusers, server, user, isSubserver])

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: '',
      permissions: [],
      draegonPermissions: [],
    },
  })

  // Update form when subuser is loaded
  useEffect(() => {
    if (subuser) {
      form.reset({
        email: subuser.email,
        permissions: subuser.permissions,
        draegonPermissions: existingDraegonPermissions,
      })
    }
  }, [subuser, existingDraegonPermissions, form])

  // Calculate which permissions the current user can edit
  const editablePermissions = useMemo(() => {
    // Get all available permissions
    const allPermissions = Object.keys(permissionCategories).flatMap(
      (category) =>
        Object.keys(
          permissionCategories[category as keyof typeof permissionCategories]
            .keys
        ).map((key) => `${category}.${key}`)
    )

    // If user is admin or has wildcard access, they can assign all permissions
    if (effectiveIsAdmin || permissions.includes('*')) {
      return allPermissions
    }

    // Otherwise, filter to only what they can access
    const filtered = allPermissions.filter((permission) =>
      permissions.includes(permission)
    )
    return filtered
  }, [permissions, effectiveIsAdmin])

  // Check if a permission is available to be granted
  const canAssignPermission = (permission: string) => {
    return editablePermissions.includes(permission)
  }

  const handleSubmit = async (values: FormValues) => {
    if (!server || !user?.token) return

    setIsSubmitting(true)
    setError(null)

    try {
      // First, create or update the subuser
      const result = await createOrUpdateSubuser(
        server.uuid,
        {
          email: values.email,
          permissions: values.permissions,
        },
        subuser || undefined
      )

      // For new users, we need to wait for the subuser to be created before updating draegon permissions
      // For existing users, we can update draegon permissions immediately
      // Skip draegon permissions entirely for subservers
      if (
        !isSubserver &&
        (values.draegonPermissions.length > 0 ||
          (!isNewUser && existingDraegonPermissions.length > 0))
      ) {
        try {
          await updateDraegonPermissions(
            user.token,
            server.uuid,
            result.uuid, // Use the result UUID to ensure we have the correct user ID
            values.draegonPermissions as DraegonPermission[]
          )
        } catch (draegonError) {
          console.error('Failed to update draegon permissions:', draegonError)
          // Show warning but don't fail the entire operation
          toast.warning(
            'User saved but additional permissions could not be updated'
          )
        }
      }

      toast.success(
        subuser ? 'User permissions updated' : 'User invited successfully'
      )

      if (subuser) {
        updateSubuser(result)
      } else {
        appendSubuser(result)
      }

      // Navigate back to users list
      router.push(`/server/${serverId}/users`)
    } catch (error) {
      console.error('Failed to save user:', error)
      setError('There was an error saving the user. Please try again.')
      toast.error(subuser ? 'Failed to update user' : 'Failed to invite user')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Helper function to toggle all permissions in a category
  const toggleCategoryPermissions = (category: string, checked: boolean) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    // Filter to only include permissions this user can assign
    const assignablePermissions =
      categoryPermissions.filter(canAssignPermission)

    const currentPermissions = form.getValues('permissions')

    if (checked) {
      // Add all permissions from this category that user can assign
      const newPermissions = [
        ...new Set([...currentPermissions, ...assignablePermissions]),
      ]
      form.setValue('permissions', newPermissions)
    } else {
      // Remove all permissions from this category
      form.setValue(
        'permissions',
        currentPermissions.filter(
          (perm) => !assignablePermissions.includes(perm)
        )
      )
    }
  }

  // Check if all permissions in a category are selected
  const isCategoryFullySelected = (category: string) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    // Filter to only include permissions this user can assign
    const assignablePermissions =
      categoryPermissions.filter(canAssignPermission)

    // If user can't assign any permissions in this category, it's not selected
    if (assignablePermissions.length === 0) return false

    const currentPermissions = form.watch('permissions')

    return assignablePermissions.every((perm) =>
      currentPermissions.includes(perm)
    )
  }

  // Check if any permissions in a category can be assigned
  const canAssignAnyInCategory = (category: string) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    return categoryPermissions.some(canAssignPermission)
  }

  if (isLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex justify-center items-center h-64">
          <Spinner size="lg" />
        </div>
      </div>
    )
  }

  if (error && !isNewUser) {
    return (
      <div className="container mx-auto p-4 max-w-4xl">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => router.push(`/server/${serverId}/users`)}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Users
        </Button>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push(`/server/${serverId}/users`)}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Users
        </Button>
      </div>

      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">
            {subuser ? 'Edit User Permissions' : 'Invite New User'}
          </h1>
          <p className="text-muted-foreground mt-2">
            {subuser
              ? `Modify permissions for ${subuser.email}.`
              : 'Invite a new user to access this server with specific permissions.'}
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
          >
            {!subuser && (
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="user@example.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Permissions</h2>
              {Object.entries(permissionCategories).map(
                ([category, categoryData]) => (
                  <div
                    key={category}
                    className="border rounded-lg overflow-hidden"
                  >
                    <div className="bg-muted p-4 flex items-center">
                      <h3 className="text-sm uppercase flex-1 font-semibold">
                        {category}
                      </h3>
                      <Checkbox
                        checked={isCategoryFullySelected(category)}
                        onCheckedChange={(checked) =>
                          toggleCategoryPermissions(category, Boolean(checked))
                        }
                        disabled={!canAssignAnyInCategory(category)}
                        aria-label={`Toggle all ${category} permissions`}
                      />
                    </div>
                    <div className="p-4 bg-card">
                      <p className="text-sm text-muted-foreground mb-4">
                        {categoryData.description}
                      </p>
                      <div className="space-y-2">
                        {Object.entries(categoryData.keys).map(
                          ([key, description]) => {
                            const permission =
                              `${category}.${key}` as SubuserPermission
                            return (
                              <FormField
                                key={permission}
                                control={form.control}
                                name="permissions"
                                render={({ field }) => (
                                  <div className="border border-transparent rounded p-3 transition-colors duration-100 hover:border-border hover:bg-muted">
                                    <FormItem className="flex items-start space-x-3 space-y-0">
                                      <FormControl>
                                        <Checkbox
                                          checked={field.value?.includes(
                                            permission
                                          )}
                                          onCheckedChange={(checked) => {
                                            const updatedPermissions = checked
                                              ? [...field.value, permission]
                                              : field.value.filter(
                                                  (p) => p !== permission
                                                )
                                            form.setValue(
                                              'permissions',
                                              updatedPermissions
                                            )
                                          }}
                                          disabled={
                                            !canAssignPermission(permission)
                                          }
                                        />
                                      </FormControl>
                                      <div className="flex-1 leading-none">
                                        <FormLabel
                                          className={`font-medium cursor-pointer ${
                                            !canAssignPermission(permission)
                                              ? 'text-muted-foreground'
                                              : ''
                                          }`}
                                        >
                                          {key}
                                        </FormLabel>
                                        <p className="text-xs text-muted-foreground mt-1">
                                          {description}
                                        </p>
                                      </div>
                                    </FormItem>
                                  </div>
                                )}
                              />
                            )
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Draegon Permissions Section - Only show for main servers */}
            {!isSubserver && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">
                  Additional Permissions
                </h2>
                <div className="border rounded-lg overflow-hidden">
                  <div className="bg-muted p-4">
                    <h3 className="text-sm uppercase font-semibold">
                      Project Management
                    </h3>
                  </div>
                  <div className="p-4 bg-card">
                    <p className="text-sm text-muted-foreground mb-4">
                      Control access to project-level server management
                      features.
                    </p>
                    <div className="space-y-2">
                      {Object.entries(draegonPermissionDescriptions).map(
                        ([permission, description]) => (
                          <FormField
                            key={permission}
                            control={form.control}
                            name="draegonPermissions"
                            render={({ field }) => (
                              <div className="border border-transparent rounded p-3 transition-colors duration-100 hover:border-border hover:bg-muted">
                                <FormItem className="flex items-start space-x-3 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value?.includes(
                                        permission
                                      )}
                                      onCheckedChange={(checked) => {
                                        const updatedPermissions = checked
                                          ? [...field.value, permission]
                                          : field.value.filter(
                                              (p) => p !== permission
                                            )
                                        form.setValue(
                                          'draegonPermissions',
                                          updatedPermissions
                                        )
                                      }}
                                    />
                                  </FormControl>
                                  <div className="flex-1 leading-none">
                                    <FormLabel className="font-medium cursor-pointer">
                                      {permission.split('.')[1]}
                                    </FormLabel>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {description}
                                    </p>
                                  </div>
                                </FormItem>
                              </div>
                            )}
                          />
                        )
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/server/${serverId}/users`)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Spinner size="sm" className="mr-2" />
                    {subuser ? 'Saving...' : 'Inviting...'}
                  </>
                ) : subuser ? (
                  'Save Changes'
                ) : (
                  'Invite User'
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}
