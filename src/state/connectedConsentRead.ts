/**
 * Reads one account's Connected consent from its server (decision 28) and puts
 * it into the app state. A refusal dispatches nothing, so the consent stays
 * unknown.
 */
import type { ConnectedConsentAction } from './connectedConsent';
import type { StoredAccount } from '../accounts/accountStore';
import { getPreferences } from '../api/endpoints/connectedPreferences';

/** Asks {@link account}'s server for its consent and dispatches the answer. */
export async function readConnectedConsent(
  account: StoredAccount,
  dispatch: (action: ConnectedConsentAction) => void,
): Promise<void> {
  const answer = await getPreferences(account);
  if (answer.ok) {
    const { consent } = answer.value;
    dispatch({ type: 'connectedConsent', accountKey: account.key, consent });
  }
}
