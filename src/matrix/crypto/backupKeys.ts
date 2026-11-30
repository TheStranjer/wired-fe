/**
 * The keys of the key backup (WFE-397): reading the backup's private key out of
 * secret storage (`m.megolm_backup.v1`, encrypted under the secret-storage key),
 * the base64 pair a library backup key gives, and telling the machine to back up
 * to a version with a key.
 */
import { getAccountData } from '../../api/matrix/accountData';
import type { MatrixSession } from '../../api/matrix/request';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { decryptSecret } from '../../crypto/secretStorage';
import { isRecord } from '../../lib/guards';

/** The name of the secret that holds the backup's private key. */
export const SECRET_NAME = 'm.megolm_backup.v1';

/** What setting the backup up works on. */
export type BackupTarget = {
  readonly accountKey: string;
  /** The account's Matrix user id. */
  readonly userId: string;
  readonly machine: OlmMachine;
  readonly session: MatrixSession;
};

/** The secret-storage key and the id it is stored under. */
export type Keyring = { readonly secretKey: Uint8Array<ArrayBuffer>; readonly keyId: string };

/** The `{iv, ciphertext, mac}` of {@link value}; null when it is not one. */
function secretOf(
  value: unknown,
): { readonly iv: string; readonly ciphertext: string; readonly mac: string } | null {
  if (!isRecord(value)) {
    return null;
  }
  const { iv, ciphertext, mac } = {
    iv: value['iv'],
    ciphertext: value['ciphertext'],
    mac: value['mac'],
  };
  return typeof iv === 'string' && typeof ciphertext === 'string' && typeof mac === 'string'
    ? { iv, ciphertext, mac }
    : null;
}

/** The base64 private key secret storage holds for the backup; null when it holds none under our key. */
export async function storedKey(target: BackupTarget, ring: Keyring): Promise<string | null> {
  const found = await getAccountData(target.session, { userId: target.userId, type: SECRET_NAME });
  const encrypted = found.ok ? found.value['encrypted'] : undefined;
  const secret = isRecord(encrypted) ? secretOf(encrypted[ring.keyId]) : null;
  return secret === null ? null : await decryptSecret(ring.secretKey, SECRET_NAME, secret);
}

/** Tells the machine to back up to {@link backup}'s version with its key. */
export async function enable(
  target: BackupTarget,
  backup: KeyPair & { readonly version: string },
): Promise<void> {
  const { BackupDecryptionKey } = await loadCrypto();
  const key = BackupDecryptionKey.fromBase64(backup.base64);
  try {
    await target.machine.saveBackupDecryptionKey(key, backup.version);
    await target.machine.enableBackupV1(backup.publicKey, backup.version);
  } finally {
    key.free();
  }
}

/** A backup key: its private half as base64, and its public half. */
export type KeyPair = { readonly base64: string; readonly publicKey: string };

/** The pair of {@link key}; the key is freed. */
export function pairOf(
  key: ReturnType<CryptoModule['BackupDecryptionKey']['fromBase64']>,
): KeyPair {
  const half = key.megolmV1PublicKey;
  const pair = { base64: key.toBase64(), publicKey: half.publicKeyBase64 };
  half.free();
  key.free();
  return pair;
}

/** The public key of the base64 private key {@link base64}; null when it is not a key. */
export async function publicKeyOf(base64: string): Promise<string | null> {
  const { BackupDecryptionKey } = await loadCrypto();
  try {
    return pairOf(BackupDecryptionKey.fromBase64(base64)).publicKey;
  } catch {
    return null;
  }
}
