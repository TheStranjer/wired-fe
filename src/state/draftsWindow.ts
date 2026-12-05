/**
 * Opening the account's list of unsent drafts (WFE-465): the window kind
 * `drafts`, one per account (src/features/drafts).
 */

import type { StoredAccount } from '../accounts/accountStore';
import type { WindowsAction } from '../windows/reducer';

/** The open variant of the window list's vocabulary, which this builds. */
type OpenAction = Extract<WindowsAction, { readonly type: 'open' }>;

/** The window-list transition that opens (or activates) {@link account}'s drafts. */
export function draftsWindowOpen(account: StoredAccount): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'drafts', accountKey: account.key, target: null },
    title: 'drafts',
  };
}
