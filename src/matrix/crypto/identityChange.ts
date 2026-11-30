/**
 * Whether any of some users has an identity change the reader has not dealt
 * with (WFE-401), for a room's "A member's identity changed" warning. The
 * machine exposes it on a user's identity: `identityNeedsUserApproval` (the
 * master key changed after the machine pinned another one) and
 * `hasVerificationViolation` (a user the reader verified is no longer
 * verified). Either is resolved by verifying the user again or accepting the
 * new identity, after which this answers false.
 */
import { machineOf } from './verificationFlow';
import { loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';

/** Whether {@link userId} has an identity the reader has to act on; false for a user the machine has no identity for. */
async function changed(machine: OlmMachine, userId: string): Promise<boolean> {
  const crypto = await loadCrypto();
  const identity = await machine.getIdentity(new crypto.UserId(userId));
  if (identity === undefined) {
    return false;
  }
  const answer =
    identity.hasVerificationViolation() ||
    ('identityNeedsUserApproval' in identity && identity.identityNeedsUserApproval());
  identity.free();
  return answer;
}

/**
 * Whether any of {@link userIds} has changed identity, as the machine of
 * {@link accountKey} says. False when the machine is not open or cannot say.
 */
export async function identityChanged(
  accountKey: string,
  userIds: readonly string[],
): Promise<boolean> {
  try {
    const machine = await machineOf(accountKey);
    if (machine === null) {
      return false;
    }
    const answers = await Promise.all(userIds.map(async (id) => await changed(machine, id)));
    return answers.includes(true);
  } catch {
    return false;
  }
}
