import axios from 'axios'
import { draegonConfig } from '@/config/draegon'
import {
  DraegonPermission,
  DraegonPermissionsResponse,
  DraegonPermissionsUpdateResponse,
  DraegonPermissionsDeleteResponse,
} from '@/types/draegonPermission'

// GET draegon permissions for a subuser
export const getDraegonPermissions = async (
  token: string,
  serverUuid: string,
  subuserUuid: string
): Promise<DraegonPermissionsResponse> => {
  try {
    const response = await axios.get(
      `${draegonConfig.apiBaseUrl}/api/v1/client/servers/${serverUuid}/users/${subuserUuid}/draegonperms`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    )
    return response.data
  } catch (error) {
    // If the endpoint returns 404, return empty permissions
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { permissions: [] }
    }
    throw error
  }
}

// POST/UPDATE draegon permissions for a subuser
export const updateDraegonPermissions = async (
  token: string,
  serverUuid: string,
  subuserUuid: string,
  permissions: DraegonPermission[]
): Promise<DraegonPermissionsUpdateResponse> => {
  const response = await axios.post(
    `${draegonConfig.apiBaseUrl}/api/v1/client/servers/${serverUuid}/users/${subuserUuid}/draegonperms`,
    { permissions },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    }
  )
  return response.data
}

// DELETE draegon permissions for a subuser
export const deleteDraegonPermissions = async (
  token: string,
  serverUuid: string,
  subuserUuid: string
): Promise<DraegonPermissionsDeleteResponse> => {
  const response = await axios.delete(
    `${draegonConfig.apiBaseUrl}/api/v1/client/servers/${serverUuid}/users/${subuserUuid}/draegonperms`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    }
  )
  return response.data
}
