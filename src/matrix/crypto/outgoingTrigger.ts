/**
 * The trigger of {@link processOutgoing} for an account (WFE-369): call
 * {@link triggerOutgoing} after the account's machine opens, after every
 * `receiveSyncChanges`, and after any call that makes the machine queue
 * requests (encrypting, sharing keys, verification). It reads the account's
 * session as it is at that moment, and says in the status window, once per
 * kind of failure for as long as the machine lives, that requests did not get
 * through.
 */
import { machineFor } from './machineOwner';
import { type OutgoingFailure, processOutgoing } from './outgoing';
import { describeApiError } from '../../api/errors';
import { t } from '../../i18n/translate';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';
import { capabilitiesFor } from '../../state/selectors';

/** What a failure says: the machine's own words, or the description of the API error. */
function reason(failure: OutgoingFailure): string {
  return failure.kind === 'machine' || failure.kind === 'unsupported'
    ? failure.message
    : describeApiError(failure);
}

/**
 * Sends what the machine of {@link accountKey} has queued. Does nothing when
 * the account has no machine that opens, or no Matrix session any more.
 */
export async function triggerOutgoing(deps: RefreshDeps, accountKey: string): Promise<void> {
  const opening = machineFor(accountKey);
  const machine = (await opening?.catch(() => null)) ?? null;
  const account = accountOf(deps, accountKey);
  const baseUrl = capabilitiesFor(deps.getState(), accountKey)?.matrix?.baseUrl ?? null;
  if (machine === null || account === null || baseUrl === null) {
    return;
  }
  await processOutgoing(machine, { baseUrl, token: account.token }, (failure) => {
    const text = t('matrix.crypto_send_failed', {
      handle: account.handle,
      reason: reason(failure),
    });
    printStatus(deps, 'warn', text);
  });
}
