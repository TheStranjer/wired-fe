/**
 * Follow requests windows: the transition that opens one account's pending
 * follow requests, titled `requests`, or `requests/<username>` for another
 * account's.
 */

import { accountWindowOpen } from './accountWindow';
import type { OpenAction } from './placement';
import type { StoredAccount } from '../accounts/accountStore';

/** The window-list transition that opens {@link account}'s follow requests window. */
export function requestsWindowOpen(account: StoredAccount, activeKey: string | null): OpenAction {
  return accountWindowOpen('requests', account, activeKey);
}
