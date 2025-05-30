import axios from 'axios'
import { draegonConfig } from '@/config/draegon'

interface DockerImages {
  [key: string]: string // e.g., "Java 21": "ghcr.io/pterodactyl/yolks:java_21"
}

interface EggVariable {
  id: number
  name: string
  description: string
  env_variable: string
  default_value: string
  user_viewable: boolean
  user_editable: boolean
  rules: string
}

interface EggAttributes {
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
}

interface EggObject {
  object: 'egg'
  attributes: EggAttributes
}

interface GetEggsResponse {
  object: 'list'
  data: EggObject[]
}

export default (token: string, nestId: number): Promise<GetEggsResponse> => {
  return axios
    .get(
      `${draegonConfig.apiBaseUrl}/api/v1/application/nests/${nestId}/eggs`,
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
