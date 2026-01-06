### Example Responses

### User Endpoints (Backup Operations)

| Method | Endpoint                                | Description                                      |
| ------ | --------------------------------------- | ------------------------------------------------ |
| POST   | `/api/v1/backup/{uuid}`                 | Create a backup for a server                     |
| DELETE | `/api/v1/backup/{uuid}/{snapshot_id}`   | Delete a specific backup                         |
| PUT    | `/api/v1/backup/{uuid}/{snapshot_id}`   | Update a specific backup description             |
| POST   | `/api/v1/backups/{uuid}/delete`         | Bulk delete backups                              |
| GET    | `/api/v1/backups/{uuid}`                | List all backups for a server                    |
| POST   | `/api/v1/restore/{uuid}/{snapshot_id}`  | Restore a backup                                 |
| POST   | `/api/v1/pin/{uuid}/{snapshot_id}`      | Pin a snapshot (prevent deletion)                |
| DELETE | `/api/v1/pin/{uuid}/{snapshot_id}`      | Unpin a snapshot                                 |
| GET    | `/api/v1/browse/{uuid}/{snapshot_id}`   | Browse a snapshot                                |
| GET    | `/api/v1/download/{uuid}/{snapshot_id}` | Download a specific file/directory in a snapshot |
| GET    | `/api/v1/policy/{uuid}`                 | Get backup policy for a server                   |
| PUT    | `/api/v1/policy/{uuid}`                 | Update backup policy                             |
| GET    | `/api/v1/repositories`                  | List available S3 repositories                   |
| GET    | `/api/v1/repositories/{uuid}`           | Get repository for a server (based on node)      |
| GET    | `/api/v1/tasks/{uuid}`                  | List tasks for a server                          |
| GET    | `/api/v1/tasks/{uuid}/{task_id}`        | Get task details                                 |
| POST   | `/api/v1/tasks/{uuid}/{task_id}/cancel` | Cancel a running task                            |

### Example Responses
**GET /api/v1/backups/{uuid}**
```bash
curl "http://localhost:51517/api/v1/backups/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{
  "snapshots": [
    {
      "id": "3386af1d40eb58382d64b4b999ad3f42",
      "description": "",
      "start_time": "2026-01-04T18:06:16.350520371Z",
      "end_time": "2026-01-04T18:06:16.350920521Z",
      "incomplete_reason": null,
      "root_entry": "k88309a8f28dd5079ab5f87f44549215c",
      "retention_reasons": [
        "latest-1"
      ],
      "pins": [],
      "is_pinned": false,
      "summary": {
        "size": 4480559696,
        "files": 1,
        "dirs": 1
      }
    },
    {
      "id": "7310762f04acb4d01cc4704e7cf4faf0",
      "description": "",
      "start_time": "2026-01-04T18:03:40.455474490Z",
      "end_time": "2026-01-04T18:06:14.024639216Z",
      "incomplete_reason": null,
      "root_entry": "k88309a8f28dd5079ab5f87f44549215c",
      "retention_reasons": [
        "latest-1..2"
      ],
      "pins": [],
      "is_pinned": false,
      "summary": {
        "size": 4480559696,
        "files": 1,
        "dirs": 1
      }
    },
    {
      "id": "42637e19709397e4cdce0944945665c6",
      "description": "",
      "start_time": "2026-01-04T18:01:30.788089925Z",
      "end_time": "2026-01-04T18:01:30.820747580Z",
      "incomplete_reason": null,
      "root_entry": "ka4656b793d768cd8eccf1762a0db53ef",
      "retention_reasons": [
        "latest-3"
      ],
      "pins": [],
      "is_pinned": false,
      "summary": {
        "size": 6741336929,
        "files": 2827,
        "dirs": 421
      }
    },
    {
      "id": "a459278ab8908c7fc77e546a88ce7bae",
      "description": "",
      "start_time": "2026-01-04T17:58:51.437331087Z",
      "end_time": "2026-01-04T18:00:42.550738764Z",
      "incomplete_reason": null,
      "root_entry": "ka4656b793d768cd8eccf1762a0db53ef",
      "retention_reasons": [
        "latest-3..4"
      ],
      "pins": [],
      "is_pinned": false,
      "summary": {
        "size": 6741336929,
        "files": 2827,
        "dirs": 421
      }
    }
  ],
  "total_count": 4
}
```

**POST /api/v1/backup/{uuid}**
```bash
curl -X POST "http://localhost:51517/api/v1/backup/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{"success": true,"message":"Backup started"}
```

**DELETE /api/v1/backup/{uuid}/{snapshot_id}**
```bash
curl -X DELETE "http://localhost:51517/api/v1/backup/89072ecc-4fd4-4e97-aff9-a44111ee1b68/4c98200a0a5f543d3e37d303463f92bb" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{"success":true,"message":"Backup deleted","snapshot_id":"4c98200a0a5f543d3e37d303463f92bb"}
```

**POST /api/v1/backups/{uuid}/delete**

Must provide snapshot_ids to bulk delete.

```bash
curl -X POST "http://localhost:51517/api/v1/backups/89072ecc-4fd4-4e97-aff9-a44111ee1b68/delete" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1" \
  -H "Content-Type: application/json" \
  -d '{
    "snapshot_ids": [
      "0c9bb40d9fbdb50368855f25b6e85a9d",
      "1a9c33de7363bbce6013f458d811f450"
    ]
  }'
```

Response:
```json
{
  "success": true,
  "message": "Deleted 1 snapshot(s), skipped 1 pinned snapshot(s)",
  "deleted_count": 1,
  "skipped_pinned": ["0c9bb40d9fbdb50368855f25b6e85a9d"]
}
```

Kopia manifests are immutable. When you edit a snapshot (pin, unpin, change description), Kopia:
1. Loads the old manifest
2. Creates a new manifest with the changes
3. Deletes the old manifest
4. Returns the new manifest with its new ID

**PUT /api/v1/backup/{uuid}/{snapshot_id}**
```bash
curl -X PUT "http://localhost:51517/api/v1/backup/89072ecc-4fd4-4e97-aff9-a44111ee1b68/7f3cb8df1144d8deb28e9a550b8ad595" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1" \
  -H "Content-Type: application/json" \
  -d '{"description": "My backup description"}'
```
Response:
```json
{"success":true,"message":"Snapshot updated","snapshot_id":"64fca3255e9ddbbee57aad9fe33d1497"}
```

**POST /api/v1/pin/{uuid}/{snapshot_id}**
```bash
curl -X POST "http://localhost:51517/api/v1/pin/89072ecc-4fd4-4e97-aff9-a44111ee1b68/7f3cb8df1144d8deb28e9a550b8ad595" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{"success":true,"message":"Snapshot pinned. Keep latest adjusted to 29 (base: 30, pinned: 1)","snapshot_id":"7f3cb8df1144d8deb28e9a550b8ad595"}
```

**DELETE /api/v1/pin/{uuid}/{snapshot_id}**
```bash
curl -X DELETE "http://localhost:51517/api/v1/pin/89072ecc-4fd4-4e97-aff9-a44111ee1b68/fcfccc07970a37c5fa9181aee3382f42" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{"success":true,"message":"Snapshot unpinned. Keep latest adjusted to 30 (base: 30, pinned: 0)","snapshot_id":"23a30ab41ad96c0a8c17c632f8dd0d29"}
```

**POST /api/v1/restore/{uuid}/{snapshot_id}**

Request body (All fields are optional):
| Field                | Description                                                                                                   |
|----------------------|---------------------------------------------------------------------------------------------------------------|
| `object_id`          | Restore specific file/directory (get from `/browse` endpoint). If omitted, restores full snapshot.            |
| `target_path`        | Relative path within target server (e.g., `config`, `plugins/MyPlugin`). If omitted, restores to server root. |
| `target_server_uuid` | Restore to a different server you own or have restore permission for. If omitted, restores to source server.  |

```bash
curl -X POST "http://localhost:51517/api/v1/restore/89072ecc-4fd4-4e97-aff9-a44111ee1b68/35fce68c6d0ecde077fe22d090ed0f82" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```

Response:
```json
{"success":true,"message":"Restore started to /","task_id":"1a","snapshot_id":"35fce68c6d0ecde077fe22d090ed0f82","target_server_uuid":"89072ecc-4fd4-4e97-aff9-a44111ee1b68","target_path":"/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68"}
```

**GET /api/v1/tasks/{uuid}**
```bash
curl "http://localhost:51517/api/v1/tasks/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```

Response:
```json
[
    {
        "id": "1d",
        "kind": "Snapshot",
        "description": "kopia@bero-backup:/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68 at 2026-01-05T06:15:33Z",
        "status": "RUNNING",
        "start_time": "2026-01-05T06:15:33.428214750Z",
        "end_time": null,
        "counters": {
            "hashed_bytes": 0,
            "hashed_files": 0,
            "cached_bytes": 7789912928,
            "cached_files": 2828,
            "processed_bytes": 7789912928,
            "processed_files": 2828,
            "uploaded_bytes": 0,
            "errors": 0
        }
    },
    {
        "id": "19",
        "kind": "Snapshot",
        "description": "kopia@bero-backup:/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68 at 2026-01-05T05:49:22Z",
        "status": "SUCCESS",
        "start_time": "2026-01-05T05:49:22.714866265Z",
        "end_time": "2026-01-05T05:49:24.186830063Z",
        "counters": {
            "estimated_bytes": 4480559696,
            "estimated_files": 1,
            "hashed_bytes": 0,
            "hashed_files": 0,
            "cached_bytes": 4480559696,
            "cached_files": 1,
            "processed_bytes": 4480559696,
            "processed_files": 1,
            "uploaded_bytes": 4608,
            "errors": 0
        }
    },
    {
        "id": "18",
        "kind": "Snapshot",
        "description": "kopia@bero-backup:/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68 at 2026-01-05T05:48:56Z",
        "status": "SUCCESS",
        "start_time": "2026-01-05T05:48:56.012542365Z",
        "end_time": "2026-01-05T05:48:57.849019453Z",
        "counters": {
            "estimated_bytes": 4480559696,
            "estimated_files": 1,
            "hashed_bytes": 0,
            "hashed_files": 0,
            "cached_bytes": 4480559696,
            "cached_files": 1,
            "processed_bytes": 4480559696,
            "processed_files": 1,
            "uploaded_bytes": 4609,
            "errors": 0
        }
    },
    {
        "id": "a",
        "kind": "Snapshot",
        "description": "kopia@bero-backup:/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68 at 2026-01-04T18:06:16Z",
        "status": "SUCCESS",
        "start_time": "2026-01-04T18:06:16.349333475Z",
        "end_time": "2026-01-04T18:06:17.631073162Z",
        "counters": {
            "estimated_bytes": 4480559696,
            "estimated_files": 1,
            "hashed_bytes": 0,
            "hashed_files": 0,
            "cached_bytes": 4480559696,
            "cached_files": 1,
            "processed_bytes": 4480559696,
            "processed_files": 1,
            "uploaded_bytes": 4609,
            "errors": 0
        }
    }
]
```

**GET /api/v1/tasks/{uuid}/{task_id}**
```bash
curl "http://localhost:51517/api/v1/tasks/89072ecc-4fd4-4e97-aff9-a44111ee1b68/1d" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{
    "id": "1d",
    "kind": "Snapshot",
    "description": "kopia@bero-backup:/var/lib/pterodactyl/volumes/89072ecc-4fd4-4e97-aff9-a44111ee1b68 at 2026-01-05T06:15:33Z",
    "status": "SUCCESS",
    "start_time": "2026-01-05T06:15:33.428214750Z",
    "end_time": "2026-01-05T06:15:34.519454407Z",
    "counters": {
        "estimated_bytes": 7789912928,
        "estimated_files": 2828,
        "hashed_bytes": 0,
        "hashed_files": 0,
        "cached_bytes": 7789912928,
        "cached_files": 2828,
        "processed_bytes": 7789912928,
        "processed_files": 2828,
        "uploaded_bytes": 4609,
        "errors": 0
    }
}
```

**GET /api/v1/tasks/{uuid}/{task_id}/cancel**
```bash
curl -X POST "http://localhost:51517/api/v1/tasks/89072ecc-4fd4-4e97-aff9-a44111ee1b68/1d/cancel" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```

Response:
```json
{"message": "Task cancelled","success": true}
```

**GET /api/v1/policy/{uuid}**
```bash
curl "http://localhost:51517/api/v1/policy/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```
Response:
```json
{"server_uuid":"89072ecc-4fd4-4e97-aff9-a44111ee1b68","snapshot_interval_seconds":0,"keep_latest":30,"pinned_count":0,"effective_keep_latest":30}
```

**PUT /api/v1/policy/{uuid}**
Update policy with any combination of options:
| Field                       | Description                                     |
|-----------------------------|-------------------------------------------------|
| `snapshot_interval_seconds` | Snapshot interval in seconds. 0 means disabled. |
| `keep_latest`               | Keep latest N snapshots.                        |
| `ignore_patterns`           | Ignore patterns for snapshotting.               |

```bash
curl -X PUT "http://localhost:51517/api/v1/policy/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1" \
  -H "Content-Type: application/json" \
  -d '{"keep_latest": 30, "ignore_patterns": ["**/node_modules/**", "**/vendor/**"]}'
```

Response:
```json
{"server_uuid":"89072ecc-4fd4-4e97-aff9-a44111ee1b68","snapshot_interval_seconds":0,"keep_latest":30,"pinned_count":0,"effective_keep_latest":30,"ignore_patterns":["**/node_modules/**","**/vendor/**"]}
```

```bash
curl -X PUT "http://localhost:51517/api/v1/policy/89072ecc-4fd4-4e97-aff9-a44111ee1b68" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1" \
  -H "Content-Type: application/json" \
  -d '{"snapshot_interval_seconds": 3600}'
```

Set the snapshot_interval_seconds to 0 to disable automatic scheduling.

**GET /api/v1/browse/{uuid}/{snapshot_id}?object_id=xxx**

If object_id is not provided, browses the root of the snapshot. Use the object_id from entries to browse subdirectories.

```bash
curl "http://localhost:51517/api/v1/browse/89072ecc-4fd4-4e97-aff9-a44111ee1b68/af719fee8616967d76068f441fb6c73e" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```

Response:
```json
{
    "object_id": "kf87ad73b7b177faa54e2044826dd08df",
    "entries": [
        {
            "name": "cache",
            "type": "directory",
            "modified": "2025-12-27T23:06:48Z",
            "object_id": "kf72b2c686b32dc87e633f0cd4c31dafd",
            "summary": {
                "size": 114969996,
                "files": 2,
                "dirs": 1
            }
        },
        {
            "name": "libraries",
            "type": "directory",
            "modified": "2026-01-04T15:36:22.134672204Z",
            "object_id": "keaf2d91252db767706b3b0007da75d13",
            "summary": {
                "size": 124793751,
                "files": 160,
                "dirs": 369
            }
        },
        {
            "name": "logs",
            "type": "directory",
            "modified": "2026-01-03T06:40:19Z",
            "object_id": "k8e27deae61cfb7bf9df7a694802c77fc",
            "summary": {
                "size": 271003,
                "files": 36,
                "dirs": 1
            }
        },
        {
            "name": "penus",
            "type": "directory",
            "modified": "2026-01-05T06:15:03.729703648Z",
            "object_id": "k678565b12a66370b0da9ae310da1a199",
            "summary": {
                "size": 1048588910,
                "files": 3,
                "dirs": 1
            }
        },
        {
            "name": "plugins",
            "type": "directory",
            "modified": "2026-01-04T15:41:59.40285212Z",
            "object_id": "k2323d21ca77abd4ad93817b8a01728e0",
            "summary": {
                "size": 36448627,
                "files": 51,
                "dirs": 19
            }
        },
        {
            "name": "versions",
            "type": "directory",
            "modified": "2026-01-04T15:36:31.706677486Z",
            "object_id": "k351c5bc2037585de2b4a9e24a12970b0",
            "summary": {
                "size": 76752163,
                "files": 3,
                "dirs": 3
            }
        },
        {
            "name": "world",
            "type": "directory",
            "modified": "2026-01-04T15:41:36.462840227Z",
            "object_id": "k0fbe7c420891514fbf5aa1095069d5e6",
            "summary": {
                "size": 4902560690,
                "files": 1973,
                "dirs": 14
            }
        },
        {
            "name": "world_nether",
            "type": "directory",
            "modified": "2026-01-04T15:41:44.64284447Z",
            "object_id": "k9223e610ceceaadaa7db412305df267d",
            "summary": {
                "size": 276460289,
                "files": 125,
                "dirs": 6
            }
        },
        {
            "name": "world_the_end",
            "type": "directory",
            "modified": "2026-01-04T15:41:57.498851134Z",
            "object_id": "k6d89a20e6a1f644fe96f3851d0a8e130",
            "summary": {
                "size": 1097852555,
                "files": 451,
                "dirs": 6
            }
        },
        {
            "name": ".console_history",
            "type": "file",
            "size": 1844,
            "modified": "2026-01-01T17:11:00Z",
            "object_id": "4c03f21711b9fbd7c9c70fdbe194333e"
        },
        {
            "name": ".rcon-cli.env",
            "type": "file",
            "size": 34,
            "modified": "2025-12-27T23:05:57Z",
            "object_id": "fc2d7681e98cc07c5d8eac74de990a43"
        },
        //... more entries
        {
            "name": "server.jar",
            "type": "file",
            "size": 54209060,
            "modified": "2025-12-27T23:06:20Z",
            "object_id": "Ix005326ee240967c9a040f127d6851549"
        },
        {
            "name": "server.properties",
            "type": "file",
            "size": 1715,
            "modified": "2026-01-05T06:14:15.457716591Z",
            "object_id": "e99979c75f628080acb8a5890f2a8e0a"
        }
    ],
    "summary": {
        "size": 7789912928,
        "files": 2828,
        "dirs": 421
    }
}
```

```bash
curl "http://localhost:51517/api/v1/browse/89072ecc-4fd4-4e97-aff9-a44111ee1b68/af719fee8616967d76068f441fb6c73e?object_id=k678565b12a66370b0da9ae310da1a199" \
  -H "Authorization: Bearer sk-UNhD9x4zLpzCN21pQEroGKu2AsiBhGNqY9aXmTtryZ6o9tV1"
```

Response:
```json
{
    "object_id": "k678565b12a66370b0da9ae310da1a199",
    "entries": [
        {
            "name": "1GB.test",
            "type": "file",
            "size": 1048576000,
            "modified": "2025-06-14T22:27:55Z",
            "object_id": "Ixdd351ef9d3cef0bdd3c847081fb5ffb8"
        },
        {
            "name": "paper-global.yml",
            "type": "file",
            "size": 4403,
            "modified": "2026-01-01T17:12:54Z",
            "object_id": "2e537b5c7155840aaed14a492e69e8bc"
        },
        {
            "name": "paper-world-defaults.yml",
            "type": "file",
            "size": 8507,
            "modified": "2026-01-01T17:12:54Z",
            "object_id": "7acd324dfacd3aecff23e2cea1aa03af"
        }
    ],
    "summary": {
        "size": 1048588910,
        "files": 3,
        "dirs": 1
    }
}
```