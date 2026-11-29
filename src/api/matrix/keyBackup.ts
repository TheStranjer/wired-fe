/**
 * The server-side key-backup endpoints (client-server API `key_backup.yaml`):
 * `POST`/`GET`/`PUT`/`DELETE /v3/room_keys/version[/{version}]` manage backup
 * versions, `GET`/`PUT /v3/room_keys/keys[/{roomId}[/{sessionId}]]?version=` read
 * and write the backed-up sessions. Bodies go out unchanged; answers come back
 * as `{ status, body }` text.
 */
import { type RawResponse, matrixRawRequest } from './raw';
import type { MatrixSession } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The result of every call in this module. */
type Answer = Promise<Result<RawResponse, ApiError>>;

/** A backup version and the JSON text to send to it. */
export type BackupVersionUpdate = {
  readonly version: string;
  /** The JSON text of the new `auth_data`. */
  readonly body: string;
};

/** Which backed-up sessions a keys call is about; a session needs its room. */
export type BackupKeysScope = {
  readonly version: string;
  /** Only this room's sessions; all rooms when absent. */
  readonly roomId?: string;
  /** Only this session; all of the room's when absent. */
  readonly sessionId?: string;
};

/** A {@link BackupKeysScope} and the JSON text to store in it. */
export type BackupKeysPut = BackupKeysScope & {
  /** The JSON text of the room-key backup data. */
  readonly body: string;
};

/** The path of one backup version. */
function versionPath(version: string): string {
  return `/v3/room_keys/version/${encodeURIComponent(version)}`;
}

/** The keys path for {@link scope}: all, one room, or one session of a room. */
function keysPath(scope: BackupKeysScope): string {
  if (scope.roomId === undefined) {
    return '/v3/room_keys/keys';
  }
  const room = `/v3/room_keys/keys/${encodeURIComponent(scope.roomId)}`;
  return scope.sessionId === undefined ? room : `${room}/${encodeURIComponent(scope.sessionId)}`;
}

/** Creates a backup version; `body` is the JSON text with `algorithm` and `auth_data`. */
export async function createBackupVersion(
  session: MatrixSession,
  body: string,
  signal?: AbortSignal,
): Answer {
  return await matrixRawRequest(session, {
    method: 'POST',
    path: '/v3/room_keys/version',
    body,
    signal,
  });
}

/** Fetches the backup version `version`, or the current one when it is null. */
export async function getBackupVersion(
  session: MatrixSession,
  version: string | null,
  signal?: AbortSignal,
): Answer {
  const path = version === null ? '/v3/room_keys/version' : versionPath(version);
  return await matrixRawRequest(session, { method: 'GET', path, signal });
}

/** Replaces the `auth_data` of a backup version. */
export async function updateBackupVersion(
  session: MatrixSession,
  update: BackupVersionUpdate,
  signal?: AbortSignal,
): Answer {
  return await matrixRawRequest(session, {
    method: 'PUT',
    path: versionPath(update.version),
    body: update.body,
    signal,
  });
}

/** Deletes a backup version and its keys. */
export async function deleteBackupVersion(
  session: MatrixSession,
  version: string,
  signal?: AbortSignal,
): Answer {
  return await matrixRawRequest(session, { method: 'DELETE', path: versionPath(version), signal });
}

/** Reads backed-up room keys. */
export async function getBackedUpKeys(
  session: MatrixSession,
  scope: BackupKeysScope,
  signal?: AbortSignal,
): Answer {
  return await matrixRawRequest(session, {
    method: 'GET',
    path: keysPath(scope),
    query: { version: scope.version },
    signal,
  });
}

/** Stores room keys in a backup version. */
export async function putBackedUpKeys(
  session: MatrixSession,
  put: BackupKeysPut,
  signal?: AbortSignal,
): Answer {
  return await matrixRawRequest(session, {
    method: 'PUT',
    path: keysPath(put),
    query: { version: put.version },
    body: put.body,
    signal,
  });
}
