/**
 * Restores a new device from the recovery key (WFE-396; spec "Secrets" and
 * "Cross-signing"). {@link unlockWithRecoveryKey} decodes what the reader
 * typed, checks it against the `iv` and `mac` of the default key's description,
 * decrypts the three `m.cross_signing.*` secrets, hands the seeds to the
 * machine (`importCrossSigningKeys`), signs this device with the self-signing
 * key (a signature upload) and drains what the machine queued. Then the
 * account's cross-signing state is `ready` and `onRecoveryUnlocked` (./recoveryUnlocked)
 * listeners hear it, so the key backup restore can start. The key's bytes live
 * only inside the call and are zeroed when it ends; nothing is stored.
 */
import { setCrossSigningState } from './crossSigningStore';
import { processOutgoing } from './outgoing';
import { sendRequest } from './outgoingSenders';
import { type RecoveryTarget, recoveryStatus } from './recovery';
import { notifyUnlocked } from './recoveryUnlocked';
import { getKeyCheck, getStoredSecret } from '../../api/matrix/secretStorage';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { decodeRecoveryKey } from '../../crypto/recoveryKey';
import { checkKey, decryptSecret } from '../../crypto/secretStorage';
import { type Err, type Result, ok } from '../../lib/result';

/**
 * How an unlock ended: `unlocked`; `badFormat` (not a recovery key, or its
 * parity is wrong); `wrongKey` (a recovery key, but not this account's);
 * `noStorage` (the account has no secret storage); `failed` (anything else).
 */
export type UnlockResult = 'unlocked' | 'badFormat' | 'wrongKey' | 'noStorage' | 'failed';

/** The secrets that hold the cross-signing seeds, master first. */
const SECRET_TYPES = [
  'm.cross_signing.master',
  'm.cross_signing.self_signing',
  'm.cross_signing.user_signing',
] as const;

/** An unlock that stopped for {@link reason}, as a failed result. */
function refuse(reason: UnlockResult): Err<UnlockResult> {
  return { ok: false, error: reason };
}

/** Drops the failure of a request the machine will offer again on its next run. */
function ignoreFailure(): void {
  // Nothing to tell the reader: the machine keeps what did not get through.
}

/** The target and the key whose secrets are read. */
type Vault = RecoveryTarget & { readonly keyId: string };

/** The seed of the secret {@link type}, decrypted under {@link key}. */
async function openSecret(
  vault: Vault,
  key: Uint8Array<ArrayBuffer>,
  type: string,
): Promise<Result<string, UnlockResult>> {
  const stored = await getStoredSecret(vault.session, {
    userId: vault.userId,
    type,
    keyId: vault.keyId,
  });
  if (stored === null) {
    return refuse('failed');
  }
  const seed = await decryptSecret(key, type, stored);
  return seed === null ? refuse('wrongKey') : ok(seed);
}

/** The three seeds, in the order of {@link SECRET_TYPES}; the first thing that went wrong otherwise. */
async function openSecrets(
  vault: Vault,
  key: Uint8Array<ArrayBuffer>,
): Promise<Result<readonly string[], UnlockResult>> {
  const opened = await Promise.all(
    SECRET_TYPES.map(async (type) => await openSecret(vault, key, type)),
  );
  const seeds: string[] = [];
  for (const each of opened) {
    if (!each.ok) {
      return each;
    }
    seeds.push(each.value);
  }
  return ok(seeds);
}

/** Gives {@link machine} the seeds; true when it then holds all three private keys. */
async function importSeeds(machine: OlmMachine, seeds: readonly string[]): Promise<boolean> {
  const [master, selfSigning, userSigning] = seeds;
  const status = await machine.importCrossSigningKeys(master, selfSigning, userSigning);
  const complete = status.hasMaster && status.hasSelfSigning && status.hasUserSigning;
  status.free();
  return complete;
}

/** Signs this device with the self-signing key and uploads the signature; true when the server took it. */
async function signThisDevice(target: RecoveryTarget): Promise<boolean> {
  const { machine, session } = target;
  const crypto = await loadCrypto();
  const device = await machine.getDevice(new crypto.UserId(target.userId), machine.deviceId);
  if (device === undefined) {
    return false;
  }
  const request = await device.verify();
  device.free();
  const sent = await sendRequest(session, request);
  if (sent?.ok !== true) {
    return false;
  }
  if (request.id !== undefined) {
    await machine.markRequestAsSent(request.id, request.type, sent.value.body);
  }
  return true;
}

/** The id of the account's default secret-storage key when {@link key} is its key; why not otherwise. */
async function matchingKeyId(
  target: RecoveryTarget,
  key: Uint8Array<ArrayBuffer>,
): Promise<Result<string, UnlockResult>> {
  const status = await recoveryStatus(target.session, target.userId);
  if (status.kind !== 'exists') {
    return refuse(status.kind === 'none' ? 'noStorage' : 'failed');
  }
  const check = await getKeyCheck(target.session, target.userId, status.keyId);
  if (check === null) {
    return refuse('failed');
  }
  return (await checkKey(key, check)) ? ok(status.keyId) : refuse('wrongKey');
}

/** Opens the account's secret storage with {@link key} and restores cross-signing from it. */
async function restore(
  target: RecoveryTarget,
  key: Uint8Array<ArrayBuffer>,
): Promise<UnlockResult> {
  const matching = await matchingKeyId(target, key);
  if (!matching.ok) {
    return matching.error;
  }
  const seeds = await openSecrets({ ...target, keyId: matching.value }, key);
  if (!seeds.ok) {
    return seeds.error;
  }
  if (!(await importSeeds(target.machine, seeds.value)) || !(await signThisDevice(target))) {
    return 'failed';
  }
  await processOutgoing(target.machine, target.session, ignoreFailure);
  return 'unlocked';
}

/**
 * Restores {@link target}'s cross-signing keys with the recovery key
 * {@link text} and verifies this device. On `unlocked` the account's state is
 * `ready` and the `onRecoveryUnlocked` (./recoveryUnlocked) listeners have been called. Never
 * rejects; the key is zeroed whatever happens.
 */
export async function unlockWithRecoveryKey(
  target: RecoveryTarget,
  text: string,
): Promise<UnlockResult> {
  const key = decodeRecoveryKey(text);
  if (key === null) {
    return 'badFormat';
  }
  try {
    const result = await restore(target, key);
    if (result === 'unlocked') {
      setCrossSigningState(target.accountKey, 'ready');
      notifyUnlocked(target.accountKey);
    }
    return result;
  } catch {
    return 'failed';
  } finally {
    key.fill(0);
  }
}
