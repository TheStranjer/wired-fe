/**
 * Fakes for the tests of the key backup (WFE-397): the library's backup key and
 * module, the machine's backup calls, and the answers of the account data and
 * backup-version calls.
 */
import { type Mock, vi } from 'vitest';

/** The session every test sends with. */
export const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };
/** The private key (as base64) every new backup key has. */
export const PRIVATE = 'PRIVATE';
/** The public key of {@link PRIVATE}. */
export const PUBLIC = 'pub-PRIVATE';
/** The user the backup belongs to. */
export const USER = '@lain:wired.example';
/** The secret-storage key id. */
export const KEY_ID = 'key1';

/** A backup key as the library gives it. */
type FakeKey = {
  readonly toBase64: () => string;
  readonly free: Mock;
  readonly megolmV1PublicKey: { readonly publicKeyBase64: string; readonly free: Mock };
};

/** A backup key that holds {@link text} as its private half. */
function keyOf(text: string): FakeKey {
  return {
    toBase64: () => text,
    free: vi.fn(),
    megolmV1PublicKey: { publicKeyBase64: `pub-${text}`, free: vi.fn() },
  };
}

/** The library module: random keys are {@link PRIVATE}; the text `bad` is no key. */
export const CRYPTO = {
  BackupDecryptionKey: {
    createRandomKey: (): FakeKey => keyOf(PRIVATE),
    fromBase64: (text: string): FakeKey => {
      if (text === 'bad') {
        throw new Error('not a key');
      }
      return keyOf(text);
    },
  },
};

/** What the signature of the machine says. */
export const SIGNATURES = { [USER]: { 'ed25519:DEVICE': 'sig' } };

/** A fake machine and its backup calls. */
export type FakeBackupMachine = {
  /** Stands in for an `OlmMachine`; typed `never` because test support may not import the crypto layer. */
  readonly machine: never;
  readonly fake: Record<string, Mock>;
};

/** A machine whose calls all work; `over` replaces any of them. */
export function backupMachine(over: Record<string, unknown> = {}): FakeBackupMachine {
  const fake = {
    sign: vi.fn().mockResolvedValue({ asJSON: () => JSON.stringify(SIGNATURES), free: vi.fn() }),
    saveBackupDecryptionKey: vi.fn().mockResolvedValue(undefined),
    enableBackupV1: vi.fn().mockResolvedValue(undefined),
    backupRoomKeys: vi.fn().mockResolvedValue(undefined),
    isBackupEnabled: vi.fn().mockResolvedValue(false),
    ...over,
  };
  return { fake, machine: fake as never };
}

/** The error of a call that asked for something that does not exist. */
export const NOT_FOUND = {
  ok: false,
  error: {
    kind: 'matrix',
    status: 404,
    error: { type: 'not-found', errcode: 'M_NOT_FOUND', message: 'none' },
  },
} as const;

/** The error of a call that never got an answer. */
export const DOWN = { ok: false, error: { kind: 'network', message: 'down' } } as const;

/** A raw 200 answer with the JSON {@link body}. */
export function raw(body: unknown): { ok: true; value: { status: number; body: string } } {
  return { ok: true, value: { status: 200, body: JSON.stringify(body) } };
}

/** The answer of a backup-version read: version {@link version} over {@link publicKey}. */
export function versionAnswer(version: string, publicKey: string): ReturnType<typeof raw> {
  return raw({
    version,
    algorithm: 'm.megolm_backup.v1.curve25519-aes-sha2',
    auth_data: { public_key: publicKey },
  });
}
