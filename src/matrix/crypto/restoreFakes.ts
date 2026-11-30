/**
 * Fakes for the tests of the key backup restore (WFE-398): a machine that holds
 * a backup key and imports what it is given, and the answers of the backed-up
 * keys and backup-version calls. The tests mock `loadCrypto` to answer the
 * `CRYPTO` of ./decryptFakes, whose `RoomId` keeps its id in `value`.
 */
import { type Mock, vi } from 'vitest';

/** The backup version every test restores from. */
export const VERSION = '7';

/** The session every test sends with. */
export const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };

/** A raw 200 answer with the JSON {@link body}. */
export function raw(body: unknown): { ok: true; value: { status: number; body: string } } {
  return { ok: true, value: { status: 200, body: JSON.stringify(body) } };
}

/** The `KeyBackupData` of a session whose encrypted text is {@link text}. */
function data(text: string): unknown {
  return {
    first_message_index: 0,
    forwarded_count: 0,
    is_verified: true,
    session_data: { ephemeral: 'e', mac: 'm', ciphertext: text },
  };
}

/** The sessions {@link ids} as the server sends them for one room; each one's text is its id. */
function sessions(ids: readonly string[]): { sessions: Record<string, unknown> } {
  return { sessions: Object.fromEntries(ids.map((id) => [id, data(id)])) };
}

/** The answer for every room: {@link rooms} maps a room id to its session ids. */
export function allAnswer(rooms: Record<string, readonly string[]>): ReturnType<typeof raw> {
  const entries = Object.entries(rooms).map(([id, ids]) => [id, sessions(ids)] as const);
  return raw({ rooms: Object.fromEntries(entries) });
}

/** The answer for one room. */
export function roomAnswer(ids: readonly string[]): ReturnType<typeof raw> {
  return raw(sessions(ids));
}

/** The answer for one session. */
export function sessionAnswer(id: string): ReturnType<typeof raw> {
  return raw(data(id));
}

/** The answer of a backup-version read that says the backup holds {@link count} keys. */
export function versionAnswer(count: number | null): ReturnType<typeof raw> {
  const base = {
    version: VERSION,
    algorithm: 'm.megolm_backup.v1.curve25519-aes-sha2',
    auth_data: { public_key: 'pub' },
    etag: '1',
  };
  return raw(count === null ? base : { ...base, count });
}

/** The error of a call that never got an answer. */
export const DOWN = { ok: false, error: { kind: 'network', message: 'down' } } as const;

/** What {@link restoreMachine} is told. */
type Options = {
  /** The machine holds no backup key. */
  readonly keyless?: boolean;
  /** More of the machine, e.g. what decrypts events. */
  readonly extra?: Record<string, unknown>;
};

/** A fake machine and its calls. */
export type FakeRestoreMachine = {
  /** Stands in for an `OlmMachine`; typed `never` because test support may not import the crypto layer. */
  readonly machine: never;
  readonly decryptV1: Mock;
  readonly imported: Mock;
  readonly keysFree: Mock;
};

/** A machine holding the backup key of {@link VERSION}: `decryptV1` opens every session except the text `bad`, which throws, and `junk`, which is not an object. */
export function restoreMachine(options: Options = {}): FakeRestoreMachine {
  const decryptV1 = vi.fn((_ephemeral: string, _mac: string, text: string) => {
    if (text === 'bad') {
      throw new Error('cannot decrypt');
    }
    return text === 'junk' ? '"junk"' : JSON.stringify({ session_key: `key-${text}` });
  });
  const keysFree = vi.fn();
  const imported = vi.fn(
    async (
      batch: Map<{ value: string }, Map<string, unknown>>,
      progress: (done: bigint, total: bigint, failures: bigint) => void,
    ) => {
      const keys = new Map<string, Map<string, Set<string>>>();
      let count = 0;
      for (const [room, opened] of batch) {
        const ids = new Set<string>();
        for (const id of opened.keys()) {
          ids.add(id);
          count += 1;
          progress(BigInt(count), BigInt(count), 0n);
        }
        keys.set(room.value, new Map([['sender', ids]]));
      }
      return await Promise.resolve({
        importedCount: count,
        totalCount: count,
        keys: () => keys,
        free: vi.fn(),
      });
    },
  );
  const held =
    options.keyless === true
      ? { decryptionKey: undefined, backupVersion: undefined, free: keysFree }
      : {
          decryptionKey: { decryptV1, free: vi.fn() },
          backupVersion: VERSION,
          free: keysFree,
        };
  const fake = {
    getBackupKeys: vi.fn().mockResolvedValue(held),
    importBackedUpRoomKeys: imported,
    ...options.extra,
  };
  return { machine: fake as never, decryptV1, imported, keysFree };
}
