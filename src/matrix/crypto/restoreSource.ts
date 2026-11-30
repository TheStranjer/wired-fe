/**
 * Where the restore (WFE-398) gets backed-up room keys from: a {@link Source}
 * hands out one room's sessions at a time, in the order they are to be
 * imported. A backup of at most {@link LARGE_BACKUP} keys is fetched whole with
 * one call; a larger one, or one whose size the server does not say, is
 * fetched room by room, so no answer grows without bound. Either way, rooms
 * with undecryptable events come before the rest.
 */
import {
  type BackedUpRooms,
  readAllKeys,
  readRoomKeys,
  readSessionKey,
} from '../../api/matrix/backedUpKeys';
import { readBackupCount } from '../../api/matrix/backupInfo';
import {
  type BackupKeysScope,
  getBackedUpKeys,
  getBackupVersion,
} from '../../api/matrix/keyBackup';
import type { MatrixSession } from '../../api/matrix/request';

/** The most keys a backup may hold to be fetched with one call. */
export const LARGE_BACKUP = 500;

/** The rooms to import, in order, and a way to fetch each one's sessions. */
export type Source = {
  readonly rooms: readonly string[];
  /** The number of keys the backup holds, when the server said. */
  readonly total: number | null;
  /** The sessions of one room; null when the server could not give them. */
  readonly get: (roomId: string) => Promise<BackedUpRooms | null>;
};

/** What the backup is read with. */
export type BackupAccess = { readonly session: MatrixSession; readonly version: string };

/** The sessions {@link scope} names, read from the backup; null when the server did not give them. */
export async function fetchScope(
  session: MatrixSession,
  scope: BackupKeysScope,
): Promise<BackedUpRooms | null> {
  const answer = await getBackedUpKeys(session, scope);
  if (!answer.ok) {
    return null;
  }
  if (scope.roomId !== undefined && scope.sessionId !== undefined) {
    return readSessionKey(answer.value, { roomId: scope.roomId, sessionId: scope.sessionId });
  }
  return scope.roomId === undefined
    ? readAllKeys(answer.value)
    : readRoomKeys(answer.value, scope.roomId);
}

/** {@link rooms} then the rest of {@link known}, with no room twice. */
function ordered(rooms: readonly string[], known: Iterable<string>): readonly string[] {
  return [...new Set([...rooms, ...known])];
}

/** A source over the whole backup {@link all}, already fetched. */
function wholeSource(all: BackedUpRooms, rooms: readonly string[]): Source {
  const total = [...all.values()].reduce((sum, sessions) => sum + sessions.size, 0);
  return {
    rooms: ordered(rooms, all.keys()),
    total,
    get: async (roomId) => {
      const sessions = all.get(roomId);
      return await Promise.resolve(
        sessions === undefined ? new Map() : new Map([[roomId, sessions]]),
      );
    },
  };
}

/**
 * The source of the backup {@link access}: fetched whole when it is small
 * enough, else room by room over {@link rooms} (the rooms to ask for, with
 * the ones that matter most first). Null when the server would not give it.
 */
export async function sourceOf(
  access: BackupAccess,
  rooms: readonly string[],
): Promise<Source | null> {
  const { session, version } = access;
  const info = await getBackupVersion(session, version);
  const count = info.ok ? readBackupCount(info.value) : null;
  if (count !== null && count <= LARGE_BACKUP) {
    const all = await fetchScope(session, { version });
    return all === null ? null : wholeSource(all, rooms);
  }
  return {
    rooms,
    total: count,
    get: async (roomId) => await fetchScope(session, { version, roomId }),
  };
}
