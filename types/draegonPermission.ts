// Draegon permission types
export type DraegonPermission =
  | 'project.createserver'
  | 'project.deleteserver'
  | 'project.editserver'

export const draegonPermissionDescriptions: Record<DraegonPermission, string> =
  {
    'project.createserver': 'Create new servers in this project',
    'project.deleteserver': 'Delete servers from this project',
    'project.editserver': 'Edit server configurations in this project',
  }

export interface DraegonPermissionsResponse {
  permissions: DraegonPermission[]
}

export interface DraegonPermissionsUpdateResponse {
  success: boolean
  message: string
  permissions: DraegonPermission[]
}

export interface DraegonPermissionsDeleteResponse {
  success: boolean
  message: string
}
