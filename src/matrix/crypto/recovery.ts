/**
 * The account's recovery (WFE-392): secret storage, "4S", holding the
 * cross-signing private keys under a key the user keeps as the recovery key.
 * {@link recoveryStatus} reads whether the account has a default key;
 * {@link setUpRecovery} makes one: a new key, its description in account data,
 * the three cross-signing secrets encrypted under it and, last, the default
 * key pointer, so a setup that stops half way leaves the account as it was.
 * The recovery key is shown once and kept nowhere: until the reader says it is
 * saved ({@link acknowledgeRecovery}) it waits in memory, so closing the
 * window does not lose it.
 */
import { type AccountData, getAccountData, setAccountData } from '../../api/matrix/accountData';
import type { MatrixSession } from '../../api/matrix/request';
import type { OlmMachine } from '../../crypto/machine';
import { encodeRecoveryKey } from '../../crypto/recoveryKey';
import {
  describeKey,
  encryptSecret,
  generateKeyId,
  generateSecretKey,
} from '../../crypto/secretStorage';

/** What account data says about the account's secret storage. */
export type RecoveryStatus =
  | { readonly kind: 'none' }
  | { readonly kind: 'exists'; readonly keyId: string }
  | { readonly kind: 'error' };

/** What setting recovery up works on. */
export type RecoveryTarget = {
  readonly accountKey: string;
  /** The account's Matrix user id. */
  readonly userId: string;
  readonly machine: OlmMachine;
  readonly session: MatrixSession;
};

/** The account data that names the default secret-storage key. */
const DEFAULT_KEY = 'm.secret_storage.default_key';

/** The name the key's description carries. */
const KEY_NAME = 'WiredFE recovery key';

/** The recovery keys that were made and not yet acknowledged, by account key. */
const PENDING = new Map<string, string>();

/** Whether the account of {@link userId} has a default secret-storage key. */
export async function recoveryStatus(
  session: MatrixSession,
  userId: string,
): Promise<RecoveryStatus> {
  const found = await getAccountData(session, { userId, type: DEFAULT_KEY });
  if (found.ok) {
    const keyId = found.value['key'];
    return typeof keyId === 'string' ? { kind: 'exists', keyId } : { kind: 'none' };
  }
  const missing = found.error.kind === 'matrix' && found.error.error.type === 'not-found';
  return missing ? { kind: 'none' } : { kind: 'error' };
}

/** The cross-signing private keys of {@link machine} as the secrets that hold them, by secret name; null when it lacks one. */
async function crossSigningSecrets(machine: OlmMachine): Promise<Map<string, string> | null> {
  const exported = await machine.exportCrossSigningKeys();
  if (exported === undefined) {
    return null;
  }
  const { masterKey, self_signing_key: selfSigning, userSigningKey: userSigning } = exported;
  exported.free();
  if (masterKey === undefined || selfSigning === undefined || userSigning === undefined) {
    return null;
  }
  return new Map([
    ['m.cross_signing.master', masterKey],
    ['m.cross_signing.self_signing', selfSigning],
    ['m.cross_signing.user_signing', userSigning],
  ]);
}

/** The account data of the new key: its description, each secret under it, then the default key pointer. */
async function accountDataOf(
  secrets: ReadonlyMap<string, string>,
  key: Uint8Array<ArrayBuffer>,
): Promise<readonly (readonly [string, AccountData])[]> {
  const keyId = generateKeyId();
  const entries: (readonly [string, AccountData])[] = [
    [`m.secret_storage.key.${keyId}`, await describeKey(key, KEY_NAME)],
  ];
  for (const [name, seed] of secrets) {
    entries.push([name, { encrypted: { [keyId]: await encryptSecret(key, name, seed) } }]);
  }
  entries.push([DEFAULT_KEY, { key: keyId }]);
  return entries;
}

/**
 * Sets up secret storage for {@link target}'s account and returns its recovery
 * key, to be shown once; null when this device does not hold all three
 * cross-signing keys or a write was refused. The key waits in memory until
 * {@link acknowledgeRecovery}.
 */
export async function setUpRecovery(target: RecoveryTarget): Promise<string | null> {
  const secrets = await crossSigningSecrets(target.machine);
  if (secrets === null) {
    return null;
  }
  const key = generateSecretKey();
  for (const [type, content] of await accountDataOf(secrets, key)) {
    const written = await setAccountData(target.session, { userId: target.userId, type, content });
    if (!written.ok) {
      return null;
    }
  }
  const recoveryKey = encodeRecoveryKey(key);
  PENDING.set(target.accountKey, recoveryKey);
  return recoveryKey;
}

/** The recovery key of {@link accountKey} that was made and not yet acknowledged; null when there is none. */
export function pendingRecoveryKey(accountKey: string): string | null {
  return PENDING.get(accountKey) ?? null;
}

/** The reader has saved the recovery key of {@link accountKey}: it is forgotten here. */
export function acknowledgeRecovery(accountKey: string): void {
  PENDING.delete(accountKey);
}
