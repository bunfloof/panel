import useSWR from 'swr';
import http, { getPaginationSet } from '@/api/http';
import { ServerBackup } from '@/api/server/types';
import { rawDataToServerBackup } from '@/api/transformers';
import { createContext, useContext } from 'react';

interface BackupContext {
    page: number;
    setPage: (value: number | ((s: number) => number)) => void;
}

export const ServerBackupContext = createContext<BackupContext>({ 
    page: 1, 
    setPage: () => 1 
});

export const useBackupContext = () => useContext(ServerBackupContext);

export interface BackupResponse {
    items: ServerBackup[];
    pagination: {
        totalPages: number;
        currentPage: number;
        count: number;
        perPage: number;
        total: number;
    };
    backupCount: number;
}

export function useServerBackups(serverId: string) {
    const { page } = useBackupContext();

    return useSWR<BackupResponse>(['server:backups', serverId, page], async () => {
        const { data } = await http.get(`/api/client/servers/${serverId}/backups`, { 
            params: { page } 
        });

        return {
            items: (data.data || []).map(rawDataToServerBackup),
            pagination: getPaginationSet(data.meta.pagination),
            backupCount: data.meta.backup_count,
        };
    });
}

// For server-side/direct usage (without React hooks)
export default async (serverId: string, page: number = 1): Promise<BackupResponse> => {
    const { data } = await http.get(`/api/client/servers/${serverId}/backups`, { 
        params: { page } 
    });

    return {
        items: (data.data || []).map(rawDataToServerBackup),
        pagination: getPaginationSet(data.meta.pagination),
        backupCount: data.meta.backup_count,
    };
}; 