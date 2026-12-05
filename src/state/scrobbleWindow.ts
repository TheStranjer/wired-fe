/**
 * Opening an account's scrobble window (decision 23): there is one per
 * account, so opening it again finds the window that already shows it
 * (src/windows/reducer). Also whose it is when nothing names an account.
 */

import type { AppState } from './appState';
import type { OpenAction } from './placement';
import { postingAccount } from './postingAccount';
import { activeAccount } from './selectors';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';
import type { WindowState } from '../windows/model';

/** The account a scrobble from {@link win} is posted as: its posting account, else the active one. */
export function scrobblingAccount(state: AppState, win: WindowState): StoredAccount | null {
  return postingAccount(state, win)?.account ?? activeAccount(state);
}

/** The window-list transition that opens the scrobble window of {@link account}. */
export function scrobbleWindowOpen(account: Pick<StoredAccount, 'key' | 'handle'>): OpenAction {
  return {
    type: 'open',
    ref: { kind: 'scrobble', accountKey: account.key, target: null },
    title: t('state.scrobble_title', { handle: account.handle }),
  };
}
