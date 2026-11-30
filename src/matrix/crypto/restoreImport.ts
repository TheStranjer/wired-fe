/**
 * Decrypting backed-up room keys and giving them to the machine (WFE-398). The
 * backup's decryption key is the one the machine saved
 * (`saveBackupDecryptionKey`, WFE-397); each session's `session_data` is
 * decrypted with it (`decryptV1`) and the lot is imported with
 * `importBackedUpRoomKeys`. A session that does not decrypt is skipped and
 * counted as failed; the rest still import.
 */
import type { BackedUpRooms, BackedUpSession } from '../../api/matrix/backedUpKeys';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { isRecord } from '../../lib/guards';

/** The key the backup is decrypted with, and the version it belongs to. */
export type BackupKey = {
  readonly key: { readonly decryptV1: (e: string, m: string, c: string) => string };
  readonly version: string;
};

/** What an import came to. */
export type ImportResult = {
  /** The keys the machine took. */
  readonly imported: number;
  /** The sessions that did not decrypt. */
  readonly failed: number;
  /** The sessions looked at, imported or not. */
  readonly processed: number;
  /** The sessions imported, by room id. */
  readonly sessions: ReadonlyMap<string, ReadonlySet<string>>;
};

/** The session data {@link data} holds, decrypted with {@link key}, tagged with {@link sessionId}; null when it does not decrypt. */
function decrypt(key: BackupKey['key'], sessionId: string, data: BackedUpSession): unknown {
  try {
    const clear: unknown = JSON.parse(key.decryptV1(data.ephemeral, data.mac, data.ciphertext));
    return isRecord(clear) ? { ...clear, session_id: sessionId } : null;
  } catch {
    return null;
  }
}

/**
 * Runs {@link run} with the backup key {@link machine} holds and its version.
 * Rejects when the machine holds no key; the key's memory is freed after.
 */
export async function withBackupKey<T>(
  machine: OlmMachine,
  run: (backup: BackupKey) => Promise<T>,
): Promise<T> {
  const keys = await machine.getBackupKeys();
  const key = keys.decryptionKey;
  try {
    if (key === undefined || keys.backupVersion === undefined) {
      throw new Error('no backup key');
    }
    return await run({ key, version: keys.backupVersion });
  } finally {
    key?.free();
    keys.free();
  }
}

/** What decrypting a batch gave: the clear sessions by room, and how many did not decrypt. */
type Opened = {
  readonly rooms: Map<string, Map<string, unknown>>;
  readonly failed: number;
  readonly count: number;
};

/** {@link rooms} decrypted with {@link key}. */
function openAll(key: BackupKey['key'], rooms: BackedUpRooms): Opened {
  const opened = new Map<string, Map<string, unknown>>();
  let failed = 0;
  let count = 0;
  for (const [roomId, sessions] of rooms) {
    const clear = new Map<string, unknown>();
    for (const [sessionId, data] of sessions) {
      count += 1;
      const session = decrypt(key, sessionId, data);
      if (session === null) {
        failed += 1;
      } else {
        clear.set(sessionId, session);
      }
    }
    opened.set(roomId, clear);
  }
  return { rooms: opened, failed, count };
}

/** The ids of the imported sessions of {@link keys}, the machine's `room -> sender key -> sessions`, by room. */
function sessionsOf(
  keys: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
): ReadonlyMap<string, ReadonlySet<string>> {
  return new Map(
    [...keys].map(([roomId, senders]) => [
      roomId,
      new Set([...senders.values()].flatMap((ids) => [...ids])),
    ]),
  );
}

/**
 * Imports {@link rooms} into the machine of {@link into}, decrypting with its backup key.
 * {@link progress} hears how many sessions of this batch the machine has done.
 */
export async function importSessions(
  into: { readonly machine: OlmMachine; readonly backup: BackupKey },
  rooms: BackedUpRooms,
  progress: (done: number) => void,
): Promise<ImportResult> {
  const { machine, backup } = into;
  const { RoomId } = await loadCrypto();
  const opened = openAll(backup.key, rooms);
  const batch = new Map([...opened.rooms].map(([id, sessions]) => [new RoomId(id), sessions]));
  const result = await machine.importBackedUpRoomKeys(
    batch,
    (done) => {
      progress(Number(done));
    },
    backup.version,
  );
  const sessions = sessionsOf(result.keys());
  const imported = result.importedCount;
  result.free();
  return { imported, failed: opened.failed, processed: opened.count, sessions };
}
