'use client'

import { useState, useEffect, useMemo } from 'react'
import { Subuser } from '@/api/server/users/getServerSubusers'
import { SubuserPermission, permissionCategories } from '@/types/permission'
import {
  DraegonPermission,
  draegonPermissionDescriptions,
} from '@/types/draegonPermission'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface SubuserPermissionsModalProps {
  isOpen: boolean
  onClose: () => void
  subuser: Subuser
  permissions: string[]
  draegonPermissions: string[]
  onSave: (permissions: string[], draegonPermissions: string[]) => void
  showProjectPermissions?: boolean
  currentUserPermissions?: string[]
}

export function SubuserPermissionsModal({
  isOpen,
  onClose,
  subuser,
  permissions: initialPermissions,
  draegonPermissions: initialDraegonPermissions,
  onSave,
  showProjectPermissions = true,
  currentUserPermissions = [],
}: SubuserPermissionsModalProps) {
  const [permissions, setPermissions] = useState<string[]>(initialPermissions)
  const [draegonPermissions, setDraegonPermissions] = useState<string[]>(
    showProjectPermissions ? initialDraegonPermissions : []
  )

  // Update state when props change (when modal opens with different subuser)
  useEffect(() => {
    setPermissions(initialPermissions)
    setDraegonPermissions(
      showProjectPermissions ? initialDraegonPermissions : []
    )
  }, [
    initialPermissions,
    initialDraegonPermissions,
    isOpen,
    showProjectPermissions,
  ])

  const handleSave = () => {
    onSave(permissions, showProjectPermissions ? draegonPermissions : [])
    onClose()
  }

  const handleReset = () => {
    setPermissions(initialPermissions)
    setDraegonPermissions(
      showProjectPermissions ? initialDraegonPermissions : []
    )
  }

  // Helper function to toggle all permissions in a category
  const toggleCategoryPermissions = (category: string, checked: boolean) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    // Filter to only include permissions the current user can assign
    const assignablePermissions = categoryPermissions.filter(permission => canAssignPermission(permission))

    if (checked) {
      // Add all assignable permissions from this category
      setPermissions([...new Set([...permissions, ...assignablePermissions])])
    } else {
      // Remove all assignable permissions from this category
      setPermissions(permissions.filter((perm) => !assignablePermissions.includes(perm)))
    }
  }

  // Check if all permissions in a category are selected
  const isCategoryFullySelected = (category: string) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    return categoryPermissions.every((perm) => permissions.includes(perm))
  }

  // Check if current user can assign a specific permission
  const canAssignPermission = (permission: string) => {
    // If currentUserPermissions is empty, assume no restrictions (server owner)
    if (currentUserPermissions.length === 0) return true
    return currentUserPermissions.includes(permission)
  }

  // Check if any permissions in a category can be assigned by current user
  const canAssignAnyInCategory = (category: string) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    return categoryPermissions.some((permission) =>
      canAssignPermission(permission)
    )
  }

  // Check if all assignable permissions in a category are selected
  const isCategoryFullySelectedWithRestrictions = (category: string) => {
    const categoryPermissions = Object.keys(
      permissionCategories[category as keyof typeof permissionCategories].keys
    ).map((key) => `${category}.${key}`)

    const assignablePermissions = categoryPermissions.filter((permission) =>
      canAssignPermission(permission)
    )
    if (assignablePermissions.length === 0) return false

    return assignablePermissions.every((perm) => permissions.includes(perm))
  }

  const isCurrentUserRestricted = currentUserPermissions.length > 0

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Manage Permissions for {subuser.email || subuser.username}
          </DialogTitle>
          <DialogDescription>
            Select the permissions this user will have on the new server.
            {isCurrentUserRestricted && (
              <span className="block text-amber-600 mt-2">
                ⚠️ You can only grant permissions that you currently have.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Regular Permissions */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Server Permissions</h3>
            {Object.entries(permissionCategories).map(
              ([category, categoryData]) => {
                const categoryHasAssignablePermissions =
                  canAssignAnyInCategory(category)

                return (
                  <div
                    key={category}
                    className={`border rounded-lg overflow-hidden ${
                      !categoryHasAssignablePermissions ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="bg-muted p-4 flex items-center">
                      <h4 className="text-sm uppercase flex-1 font-semibold">
                        {category}
                        {!categoryHasAssignablePermissions && (
                          <span className="ml-2 text-xs normal-case text-muted-foreground">
                            (No assignable permissions)
                          </span>
                        )}
                      </h4>
                      <Checkbox
                        checked={isCategoryFullySelectedWithRestrictions(
                          category
                        )}
                        onCheckedChange={(checked) =>
                          toggleCategoryPermissions(category, Boolean(checked))
                        }
                        disabled={!categoryHasAssignablePermissions}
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
                            const canAssign = canAssignPermission(permission)

                            return (
                              <div
                                key={permission}
                                className={`border border-transparent rounded p-3 transition-colors duration-100 ${
                                  canAssign
                                    ? 'hover:border-border hover:bg-muted'
                                    : 'opacity-50'
                                }`}
                              >
                                <div className="flex items-start space-x-3">
                                  <Checkbox
                                    checked={permissions.includes(permission)}
                                    onCheckedChange={(checked) => {
                                      if (checked) {
                                        setPermissions([
                                          ...permissions,
                                          permission,
                                        ])
                                      } else {
                                        setPermissions(
                                          permissions.filter(
                                            (p) => p !== permission
                                          )
                                        )
                                      }
                                    }}
                                    disabled={!canAssign}
                                  />
                                  <div className="flex-1 leading-none">
                                    <Label
                                      className={`font-medium cursor-pointer ${
                                        !canAssign
                                          ? 'text-muted-foreground'
                                          : ''
                                      }`}
                                    >
                                      {key}
                                      {!canAssign && (
                                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                                          (You don't have this permission)
                                        </span>
                                      )}
                                    </Label>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {description}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )
              }
            )}
          </div>

          {/* Draegon Permissions - Only show if showProjectPermissions is true */}
          {showProjectPermissions && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Project Permissions</h3>
              <div className="border rounded-lg overflow-hidden">
                <div className="bg-muted p-4">
                  <h4 className="text-sm uppercase font-semibold">
                    Project Management
                  </h4>
                </div>
                <div className="p-4 bg-card">
                  <p className="text-sm text-muted-foreground mb-4">
                    Control access to project-level server management features.
                  </p>
                  <div className="space-y-2">
                    {Object.entries(draegonPermissionDescriptions).map(
                      ([permission, description]) => (
                        <div
                          key={permission}
                          className="border border-transparent rounded p-3 transition-colors duration-100 hover:border-border hover:bg-muted"
                        >
                          <div className="flex items-start space-x-3">
                            <Checkbox
                              checked={draegonPermissions.includes(permission)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setDraegonPermissions([
                                    ...draegonPermissions,
                                    permission,
                                  ])
                                } else {
                                  setDraegonPermissions(
                                    draegonPermissions.filter(
                                      (p) => p !== permission
                                    )
                                  )
                                }
                              }}
                            />
                            <div className="flex-1 leading-none">
                              <Label className="font-medium cursor-pointer">
                                {permission.split('.')[1]}
                              </Label>
                              <p className="text-xs text-muted-foreground mt-1">
                                {description}
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleReset}>
            Reset
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Permissions</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
