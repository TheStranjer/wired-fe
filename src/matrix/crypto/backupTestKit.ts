/**
 * Helpers of the key-backup setup tests (WFE-397): the mocked calls reset to
 * their defaults, a setup run over a fake machine, and secret storage holding a
 * backup key. The tests mock the modules; this file only uses them.
 */
import { vi } from 'vitest';

import { ensureBackup } from './backup';
import {
  CRYPTO,
  KEY_ID,
  NOT_FOUND,
  SESSION,
  USER,
  type FakeBackupMachine,
  raw,
} from './backupFakes';
import { recoveryStatus } from './recovery';
import { getAccountData, setAccountData } from '../../api/matrix/accountData';
import { createBackupVersion, getBackupVersion } from '../../api/matrix/keyBackup';
import { loadCrypto } from '../../crypto/load';
import { encryptSecret, generateSecretKey } from '../../crypto/secretStorage';

/** The secret-storage key every test uses. */
export const SECRET_KEY = generateSecretKey();

let counter = 0;

/** A fresh account key, so no test sees another's status. */
export function fresh(): string {
  counter += 1;
  return `account-${String(counter)}`;
}

/** Puts every mocked call back to its default: no backup on the server, every write works. */
export function resetBackupMocks(): void {
  vi.mocked(loadCrypto)
    .mockReset()
    .mockResolvedValue(CRYPTO as never);
  vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'exists', keyId: KEY_ID });
  vi.mocked(getBackupVersion).mockReset().mockResolvedValue(NOT_FOUND);
  vi.mocked(createBackupVersion)
    .mockReset()
    .mockResolvedValue(raw({ version: '7' }));
  vi.mocked(getAccountData).mockReset().mockResolvedValue(NOT_FOUND);
  vi.mocked(setAccountData).mockReset().mockResolvedValue({ ok: true, value: undefined });
}

/** Runs the setup of a fresh account over {@link made}; returns its key and the status. */
export async function run(made: FakeBackupMachine): Promise<[string, string]> {
  const accountKey = fresh();
  const target = { userId: USER, session: SESSION, accountKey, machine: made.machine };
  return [accountKey, await ensureBackup(target, SECRET_KEY)];
}

/** Makes secret storage hold {@link text} as the backup key, under {@link keyId}. */
export async function holding(text: string, keyId = KEY_ID): Promise<void> {
  const secret = await encryptSecret(SECRET_KEY, 'm.megolm_backup.v1', text);
  vi.mocked(getAccountData).mockResolvedValue({
    ok: true,
    value: { encrypted: { [keyId]: secret } },
  });
}
