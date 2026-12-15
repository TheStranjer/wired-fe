/**
 * Opens an account's default timeline (WFE-502, decision 28): reads the chosen
 * one, applies the fallback rule to what the account can show, and opens the
 * window of any kind but home — which a desk with no layout already holds.
 * Whatever happens, the pending flag is cleared; a read that fails is silent
 * and means home.
 */

import { appStores } from './stores';
import type { StoredAccount } from '../accounts/accountStore';
import type { DefaultTimeline } from '../api/schemas/sharedSettings';
import { hasFeature } from '../capabilities/capabilities';
import type { AppState } from '../state/appState';
import { accountWindowOpen } from '../state/accountWindow';
import { consentOf } from '../state/connectedConsent';
import { readDefaultTimeline } from '../state/defaultTimelineStore';
import { effectiveDefault } from '../state/effectiveDefault';
import { capabilitiesFor } from '../state/selectors';
import type { Dispatch } from '../state/StateContext';

/** The timeline {@link account} starts on in {@link state}; home when anything is missing or fails. */
async function startingTimeline(account: StoredAccount, state: AppState): Promise<DefaultTimeline> {
  const capabilities = capabilitiesFor(state, account.key);
  if (capabilities === null) {
    return 'home';
  }
  const hasSettingsStore = hasFeature(capabilities, 'settingsStore');
  const read = await readDefaultTimeline(account, {
    store: appStores().settings,
    hasSettingsStore,
  });
  return read.ok
    ? effectiveDefault(read.value, capabilities, consentOf(state, account.key))
    : 'home';
}

/** Opens and focuses {@link account}'s default timeline, then clears the pending flag. */
export async function openDefaultTimeline(
  account: StoredAccount,
  state: AppState,
  dispatch: Dispatch,
): Promise<void> {
  const kind = await startingTimeline(account, state);
  if (kind !== 'home') {
    dispatch({ type: 'windows', action: accountWindowOpen(kind, account, state.activeAccountKey) });
  }
  dispatch({ type: 'defaultTimelinePending', pending: false });
}
