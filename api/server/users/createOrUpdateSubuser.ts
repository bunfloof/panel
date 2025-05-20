import http from '@/api/http'
import { ServerResponse } from '../types'
import { rawDataToServerSubuser, Subuser } from './getServerSubusers'

interface CreateSubuserParams {
  email: string
  permissions: string[]
}

export const createOrUpdateSubuser = async (
  serverUuid: string,
  params: CreateSubuserParams,
  subuser?: Subuser
): Promise<Subuser> => {
  try {
    const url = `/api/client/servers/${serverUuid}/users${
      subuser ? `/${subuser.uuid}` : ''
    }`
    const response = await http.post(url, params)

    return rawDataToServerSubuser(response.data)
  } catch (error) {
    console.error('Failed to create/update subuser:', error)
    throw error
  }
}

export default createOrUpdateSubuser
