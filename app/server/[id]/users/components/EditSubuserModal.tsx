'use client'

import { useState, useMemo } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Subuser } from '@/api/server/users/getServerSubusers'
import { createOrUpdateSubuser } from '@/api/server/users'
import { useServerStore } from '@/stores/serverStore'
import { useUserStore } from '@/stores/userStore'
import { toast } from 'sonner'
import { SubuserPermission, permissionCategories } from '@/types/permission'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { AlertCircle } from 'lucide-react'

interface EditSubuserModalProps {
  isOpen: boolean
  onClose: () => void
  subuser?: Subuser
  onCreated?: (subuser: Subuser) => void
  onUpdated?: (subuser: Subuser) => void
}

const formSchema = z.object({
  email: z
    .string()
    .email('Please enter a valid email address')
    .max(191, 'Email must be less than 191 characters'),
  permissions: z.array(z.string()),
})

type FormValues = z.infer<typeof formSchema>

export function EditSubuserModal({
  isOpen,
  onClose,
  subuser,
  onCreated,
  onUpdated,
}: EditSubuserModalProps) {
  const { server, permissions } = useServerStore()
  const { data: user, isAdmin } = useUserStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Check for both isAdmin and rootAdmin for backward compatibility
  const effectiveIsAdmin = isAdmin || user?.rootAdmin === true

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: subuser?.email || '',
      permissions: subuser?.permissions || [],
    },
  })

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
    if (!server) return

    setIsSubmitting(true)
    setError(null)

    try {
      const result = await createOrUpdateSubuser(
        server.uuid,
        {
          email: values.email,
          permissions: values.permissions,
        },
        subuser
      )

      toast.success(
        subuser ? 'User permissions updated' : 'User invited successfully'
      )

      if (subuser && onUpdated) {
        onUpdated(result)
      } else if (!subuser && onCreated) {
        onCreated(result)
      }

      onClose()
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {subuser ? 'Edit User Permissions' : 'Invite New User'}
          </DialogTitle>
          <DialogDescription>
            {subuser
              ? 'Modify permissions for this user.'
              : 'Invite a new user to access this server with specific permissions.'}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mt-4">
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

            <div className="my-6">
              <div className="space-y-4">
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
                            toggleCategoryPermissions(
                              category,
                              Boolean(checked)
                            )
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
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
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
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
