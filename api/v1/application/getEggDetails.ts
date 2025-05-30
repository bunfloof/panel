import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DockerImages {
  [key: string]: string // e.g., "Java 21": "ghcr.io/pterodactyl/yolks:java_21"
}

interface EggVariableAttributes {
  id: number
  egg_id: number
  name: string
  description: string
  env_variable: string
  default_value: string
  user_viewable: boolean
  user_editable: boolean
  rules: string
  created_at: string
  updated_at: string
}

interface EggVariableObject {
  object: 'egg_variable'
  attributes: EggVariableAttributes
}

interface EggDetailsAttributes {
  id: number
  uuid: string
  name: string
  nest: number
  author: string
  description: string
  docker_image: string
  docker_images: DockerImages
  config: Record<string, unknown>
  startup: string
  script: Record<string, unknown>
  created_at: string
  updated_at: string
  relationships: {
    variables: {
      object: 'list'
      data: EggVariableObject[]
    }
  }
}

interface GetEggDetailsResponse {
  object: 'egg'
  attributes: EggDetailsAttributes
}

export default (
  token: string,
  nestId: number,
  eggId: number
): Promise<GetEggDetailsResponse> => {
  return axios
    .get(
      `${draegonConfig.apiBaseUrl}/api/v1/application/nests/${nestId}/eggs/${eggId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    )
    .then(({ data }) => data)
}
