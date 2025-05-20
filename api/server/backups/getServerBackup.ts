import http from '@/api/http';
import { ServerBackup } from '@/api/server/types';
import { rawDataToServerBackup } from '@/api/transformers';

/**
 * Get a specific backup by UUID
 */
export default async (serverId: string, backupId: string): Promise<ServerBackup> => {
    const { data } = await http.get(`/api/client/servers/${serverId}/backups/${backupId}`);
    return rawDataToServerBackup(data);
}; 