/**
 * Sets up cross-signing for an account (WFE-384, decision 20; spec
 * "Cross-signing"). Once the account's machine is open and the first sync's
 * crypto step is done, {@link setupCrossSigning} asks the server for our own
 * keys and decides:
 * - the server has no master key: the machine makes the keys and they are
 *   uploaded (the server asks for no auth the first time), then `ready`;
 * - it has one and this device holds the private keys: `ready`;
 * - it has one and this device does not: `needsVerification`, because this is a
 *   new device that must be verified, or restored with the recovery key, elsewhere;
 * - the upload answers `uiaRequired` (keys already exist after all): stop with
 *   `resetRequired`. Replacing keys must be approved at the account page, and
 *   nothing here retries.
 * It runs once per machine. Never rejects.
 */
import { type CrossSigningState, setCrossSigningState } from './crossSigningStore';
import { sendRequest } from './outgoingSenders';
import { uploadDeviceSigning } from '../../api/matrix/crossSigning';
import type { MatrixSession } from '../../api/matrix/request';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine, OutgoingRequest } from '../../crypto/machine';

export { crossSigningState, onCrossSigningChange } from './crossSigningStore';

/** What the setup works on. */
type CrossSigningTarget = {
  readonly accountKey: string;
  /** The account's Matrix user id. */
  readonly userId: string;
  readonly machine: OlmMachine;
  readonly session: MatrixSession;
};

/** The machines whose setup was started; each runs it once. */
const STARTED = new WeakSet<OlmMachine>();

/** Sends {@link request} and tells the machine the answer; false when it did not get through. */
async function deliver(target: CrossSigningTarget, request: OutgoingRequest): Promise<boolean> {
  const sent = await sendRequest(target.session, request);
  if (sent?.ok !== true || request.id === undefined) {
    return false;
  }
  await target.machine.markRequestAsSent(request.id, request.type, sent.value.body);
  return true;
}

/** Fetches our own keys from the server into the machine; false when the query did not go. */
async function queryOwnKeys(target: CrossSigningTarget): Promise<boolean> {
  const crypto = await loadCrypto();
  const query = target.machine.queryKeysForUsers([new crypto.UserId(target.userId)]);
  return await deliver(target, query);
}

/** True when this device holds all three private cross-signing keys. */
async function holdsKeys(machine: OlmMachine): Promise<boolean> {
  const status = await machine.crossSigningStatus();
  return status.hasMaster && status.hasSelfSigning && status.hasUserSigning;
}

/** Makes new keys and uploads them: the device key if asked, the signing keys, then the signatures. */
async function bootstrap(target: CrossSigningTarget): Promise<CrossSigningState> {
  const made = await target.machine.bootstrapCrossSigning(true);
  const device = made.uploadKeysRequest as OutgoingRequest | undefined;
  if (device !== undefined && !(await deliver(target, device))) {
    return 'error';
  }
  const uploaded = await uploadDeviceSigning(target.session, made.uploadSigningKeysRequest.body);
  if (!uploaded.ok) {
    return 'error';
  }
  if (uploaded.value.kind === 'uiaRequired') {
    return 'resetRequired';
  }
  return (await deliver(target, made.uploadSignaturesRequest)) ? 'ready' : 'error';
}

/** What the server and this device say about our identity. */
async function decide(target: CrossSigningTarget): Promise<CrossSigningState> {
  if (!(await queryOwnKeys(target))) {
    return 'error';
  }
  const crypto = await loadCrypto();
  const identity = await target.machine.getIdentity(new crypto.UserId(target.userId));
  if (identity === undefined) {
    return await bootstrap(target);
  }
  return (await holdsKeys(target.machine)) ? 'ready' : 'needsVerification';
}

/**
 * Finds out the cross-signing state of {@link target}'s account and sets it up
 * when it has none; the state is published through `crossSigningState`. Does
 * nothing for a machine it already ran for.
 */
export async function setupCrossSigning(target: CrossSigningTarget): Promise<void> {
  if (STARTED.has(target.machine)) {
    return;
  }
  STARTED.add(target.machine);
  setCrossSigningState(target.accountKey, 'unknown');
  try {
    setCrossSigningState(target.accountKey, await decide(target));
  } catch {
    setCrossSigningState(target.accountKey, 'error');
  }
}
