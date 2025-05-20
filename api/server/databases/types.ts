export interface ServerDatabase {
  id: string
  name: string
  username: string
  connectionString: string
  allowConnectionsFrom: string
  password?: string
}

export const rawDataToServerDatabase = (data: any): ServerDatabase => ({
  id: data.id,
  name: data.name,
  username: data.username,
  connectionString: `${data.host.address}:${data.host.port}`,
  allowConnectionsFrom: data.connections_from,
  password: data.relationships.password?.attributes?.password,
})
