/**
 * Saves an account's Connected consent on its server (decision 28) and puts the
 * answer into the app state. The shell's consent question calls it, and it
 * hands back the sentence to show when the server refused.
 */
import type { ConnectedConsentAction } from './connectedConsent';
import type { StoredAccount } from '../accounts/accountStore';
import { putPreferences } from '../api/endpoints/connectedPreferences';
import { describeApiError } from '../api/errors';
import type { ChosenConsent } from '../api/schemas/connectedPreferences';
import { t } from '../i18n/translate';

export type { ChosenConsent };

/** Sends {@link consent} for {@link account}; null once the answer is kept, else why it was refused. */
export async function saveConnectedConsent(
  account: StoredAccount,
  consent: ChosenConsent,
  dispatch: (action: ConnectedConsentAction) => void,
): Promise<string | null> {
  const answer = await putPreferences(account, { consent });
  if (!answer.ok) {
    return t('app.consent.failed', { error: describeApiError(answer.error) });
  }
  dispatch({ type: 'connectedConsent', accountKey: account.key, consent: answer.value.consent });
  return null;
}
