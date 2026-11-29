/**
 * The trigger of {@link processOutgoing} for an account (WFE-369): call
 * {@link triggerOutgoing} after the account's machine opens, after every
 * `receiveSyncChanges`, and after any call that makes the machine queue
 * requests (encrypting, sharing keys, verification). It reads the account's
 * session as it is at that moment, and says in the status window, once per
 * kind of failure for as long as the machine lives, that requests did not get
 * through. A call that hands a request back (a verification step, WFE-393)
 * passes it in `direct`, and it goes out before the queue is drained.
 */
import { machineFor } from './machineOwner';
import { type OutgoingFailure, processOutgoing, sendRequests } from './outgoing';
import { describeApiError } from '../../api/errors';
import type { OutgoingRequest } from '../../crypto/machine';
import { t } from '../../i18n/translate';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';
import { capabilitiesFor } from '../../state/selectors';

/** What a failure says: the machine's own words, or the description of the API error. */
function reason(failure: OutgoingFailure): string {
  return failure.kind === 'machine' || failure.kind === 'unsupported'
    ? failure.message
    : describeApiError(failure);
}

/** Says in the status window that requests of {@link handle} did not get through. */
function reporter(deps: RefreshDeps, handle: string): (failure: OutgoingFailure) => void {
  return (failure) => {
    const text = t('matrix.crypto_send_failed', { handle, reason: reason(failure) });
    printStatus(deps, 'warn', text);
  };
}

/**
 * Sends {@link direct}, the requests a machine call handed back, and what the
 * machine of {@link accountKey} has queued. Does nothing when the account has
 * no machine that opens, or no Matrix session any more.
 */
export async function triggerOutgoing(
  deps: RefreshDeps,
  accountKey: string,
  direct: readonly OutgoingRequest[] = [],
): Promise<void> {
  const opening = machineFor(accountKey);
  const machine = (await opening?.catch(() => null)) ?? null;
  const account = accountOf(deps, accountKey);
  const baseUrl = capabilitiesFor(deps.getState(), accountKey)?.matrix?.baseUrl ?? null;
  if (machine === null || account === null || baseUrl === null) {
    return;
  }
  const session = { baseUrl, token: account.token };
  const report = reporter(deps, account.handle);
  await sendRequests({ machine, session }, direct, report);
  await processOutgoing(machine, session, report);
}
