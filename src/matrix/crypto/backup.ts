/**
 * The account's server-side key backup (WFE-397; spec "Server-side key
 * backups", algorithm `m.megolm_backup.v1.curve25519-aes-sha2`). Once secret
 * storage exists and its key is at hand, {@link ensureBackup} looks at the
 * server's current backup version:
 * - there is none: a random Curve25519 key is made, its private half goes into
 *   secret storage as `m.megolm_backup.v1`, a version is created whose
 *   `auth_data` is signed by this device and the master key, and the machine
 *   is told to back up to it;
 * - there is one and secret storage holds its key: the machine gets the key and
 *   backs up to it;
 * - there is one whose key secret storage lacks (another client made it): it
 *   is left alone, `missingKey`.
 * The outcome is published through {@link backupStatus}. {@link queueBackup}
 * asks the machine to encrypt a batch of room keys for upload; the caller sends
 * it (./outgoing). Nothing here rejects.
 */
import {
  type BackupTarget,
  type KeyPair,
  type Keyring,
  SECRET_NAME,
  enable,
  pairOf,
  publicKeyOf,
  storedKey,
} from './backupKeys';
import { type BackupStatus, setBackupStatus } from './backupStore';
import { recoveryStatus } from './recovery';
import type { ApiError } from '../../api/errors';
import { setAccountData } from '../../api/matrix/accountData';
import { BACKUP_ALGORITHM, readBackupInfo, readCreatedVersion } from '../../api/matrix/backupInfo';
import { createBackupVersion, getBackupVersion } from '../../api/matrix/keyBackup';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { encryptSecret } from '../../crypto/secretStorage';

export { backupStatus, onBackupChange } from './backupStore';
export type { BackupStatus } from './backupStore';

/** Whether {@link error} says the thing asked for does not exist. */
function isNotFound(error: ApiError): boolean {
  return error.kind === 'matrix' && error.error.type === 'not-found';
}

/** Enables the backup {@link info} when secret storage holds its key. */
async function enableExisting(
  target: BackupTarget,
  ring: Keyring,
  info: { readonly version: string; readonly publicKey: string },
): Promise<BackupStatus> {
  const base64 = await storedKey(target, ring);
  if (base64 === null || (await publicKeyOf(base64)) !== info.publicKey) {
    return 'missingKey';
  }
  await enable(target, { ...info, base64 });
  return 'enabled';
}

/** The JSON text of a new version over {@link publicKey}, its `auth_data` signed by this device and, when held, the master key. */
async function versionBody(machine: OlmMachine, publicKey: string): Promise<string> {
  const authData = { public_key: publicKey };
  const signed = await machine.sign(JSON.stringify(authData));
  const signatures: unknown = JSON.parse(signed.asJSON());
  signed.free();
  return JSON.stringify({
    algorithm: BACKUP_ALGORITHM,
    auth_data: { ...authData, signatures },
  });
}

/** Stores the private key of {@link pair} in secret storage; false when the server refused. */
async function storeKey(target: BackupTarget, ring: Keyring, pair: KeyPair): Promise<boolean> {
  const secret = await encryptSecret(ring.secretKey, SECRET_NAME, pair.base64);
  const stored = await setAccountData(target.session, {
    userId: target.userId,
    type: SECRET_NAME,
    content: { encrypted: { [ring.keyId]: secret } },
  });
  return stored.ok;
}

/** Makes a key, stores it in secret storage first (a lost version is harmless, a lost key is not), then creates the version and enables it. */
async function createBackup(target: BackupTarget, ring: Keyring): Promise<BackupStatus> {
  const { BackupDecryptionKey } = await loadCrypto();
  const pair = pairOf(BackupDecryptionKey.createRandomKey());
  if (!(await storeKey(target, ring, pair))) {
    return 'error';
  }
  const body = await versionBody(target.machine, pair.publicKey);
  const created = await createBackupVersion(target.session, body);
  const version = created.ok ? readCreatedVersion(created.value) : null;
  if (version === null) {
    return 'error';
  }
  await enable(target, { ...pair, version });
  return 'enabled';
}

/** What to do about the server's backup, given the secret-storage key. */
async function decide(
  target: BackupTarget,
  secretKey: Uint8Array<ArrayBuffer>,
): Promise<BackupStatus> {
  const recovery = await recoveryStatus(target.session, target.userId);
  if (recovery.kind !== 'exists') {
    return recovery.kind === 'none' ? 'off' : 'error';
  }
  const ring = { secretKey, keyId: recovery.keyId };
  const current = await getBackupVersion(target.session, null);
  if (!current.ok) {
    return isNotFound(current.error) ? await createBackup(target, ring) : 'error';
  }
  const info = readBackupInfo(current.value);
  return info === null ? 'error' : await enableExisting(target, ring, info);
}

/**
 * Sets up the key backup of {@link target}'s account with {@link secretKey},
 * its secret-storage key, and publishes the status. Call it once recovery is
 * set up or unlocked. Resolves to the status; never rejects.
 */
export async function ensureBackup(
  target: BackupTarget,
  secretKey: Uint8Array<ArrayBuffer>,
): Promise<BackupStatus> {
  const status = await decide(target, secretKey).catch((): BackupStatus => 'error');
  setBackupStatus(target.accountKey, status);
  return status;
}

/** The machines whose stored backup state was already looked at. */
const RESUMED = new WeakSet<OlmMachine>();

/**
 * Picks the backup up again for a machine that opens with one already on (its
 * store remembers it across reloads): the status becomes `enabled`. Looks once
 * per machine.
 */
export async function resumeBackup(accountKey: string, machine: OlmMachine): Promise<void> {
  if (RESUMED.has(machine)) {
    return;
  }
  RESUMED.add(machine);
  if (await machine.isBackupEnabled().catch(() => false)) {
    setBackupStatus(accountKey, 'enabled');
  }
}

/**
 * Has {@link machine} encrypt the room keys not yet backed up, which queues the
 * upload for the sender. False when the machine refused.
 */
export async function queueBackup(machine: OlmMachine): Promise<boolean> {
  try {
    await machine.backupRoomKeys();
    return true;
  } catch {
    return false;
  }
}
