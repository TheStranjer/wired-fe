/**
 * Sending an edit-profile form: the update goes out through the window's
 * account; a success tells the app state and the status window, a refusal is
 * kept to be shown under the form, the server's own words for a 422.
 */

import { useState } from 'react';

import { type ProfileChanges, updateCredentials } from '../../api/endpoints/profile';
import { type ApiError, describeApiError } from '../../api/errors';
import type { Account } from '../../api/schemas/account';
import { useT } from '../../i18n/I18nProvider';
import { printAction } from '../../state/appState';
import { useRefreshDeps } from '../../state/RefreshContext';
import { withFreshToken } from '../../state/refreshSession';
import { STATUS_WINDOW_ID } from '../../windows/model';

/** What came of the last save. */
type SaveOutcome =
  { readonly kind: 'saved' } | { readonly kind: 'failed'; readonly message: string };

/** The save as the form sees it. */
export type ProfileSave = {
  readonly saving: boolean;
  readonly outcome: SaveOutcome | null;
  /** Resolves to the account as it now is, or null when the instance refused. */
  readonly save: (changes: ProfileChanges) => Promise<Account | null>;
  /** Forget the last outcome. */
  readonly clear: () => void;
};

/** The words a refused save shows. */
function refusal(error: ApiError): string {
  return error.kind === 'http' && error.status === 422 ? error.message : describeApiError(error);
}

/** Saves the profile of the account {@link accountKey} names. */
export function useProfileSave(accountKey: string): ProfileSave {
  const refresh = useRefreshDeps();
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [outcome, setOutcome] = useState<SaveOutcome | null>(null);

  const save = async (changes: ProfileChanges): Promise<Account | null> => {
    setSaving(true);
    setOutcome(null);
    const result = await withFreshToken(
      refresh,
      accountKey,
      async (session) => await updateCredentials(session, changes),
    );
    setSaving(false);
    if (!result.ok) {
      setOutcome({ kind: 'failed', message: refusal(result.error) });
      return null;
    }
    setOutcome({ kind: 'saved' });
    refresh.dispatch({ type: 'accountUpdated', account: result.value });
    refresh.dispatch(printAction(STATUS_WINDOW_ID, 'info', t('features.edit_profile.saved')));
    return result.value;
  };

  const clear = (): void => {
    setOutcome(null);
  };

  return { saving, outcome, save, clear };
}
