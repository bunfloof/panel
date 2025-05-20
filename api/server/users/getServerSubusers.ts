import http from '@/api/http'
import { ServerResponse, WithAttributes } from '../types'

export interface Subuser {
  uuid: string
  username: string
  email: string
  image: string
  twoFactorEnabled: boolean
  createdAt: Date
  permissions: string[]
  can: (permission: string) => boolean
}

interface RawSubuser extends WithAttributes {
  attributes: {
    uuid: string
    username: string
    email: string
    image: string
    '2fa_enabled': boolean
    created_at: string
    permissions: string[]
  }
}

export const rawDataToServerSubuser = (data: RawSubuser): Subuser => ({
  uuid: data.attributes.uuid,
  username: data.attributes.username,
  email: data.attributes.email,
  image: data.attributes.image,
  twoFactorEnabled: data.attributes['2fa_enabled'],
  createdAt: new Date(data.attributes.created_at),
  permissions: data.attributes.permissions || [],
  can: (permission) =>
    (data.attributes.permissions || []).indexOf(permission) >= 0,
})

export const getServerSubusers = async (
  serverUuid: string
): Promise<Subuser[]> => {
  try {
    const response = await http.get<ServerResponse<RawSubuser[]>>(
      `/api/client/servers/${serverUuid}/users`
    )
    return (response.data.data || []).map(rawDataToServerSubuser)
  } catch (error) {
    console.error('Failed to get server subusers:', error)
    throw error
  }
}

export default getServerSubusers
