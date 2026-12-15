/**
 * The Connected question of the shell (decision 28): while the active account's
 * instance has the Connected timeline and the account has never chosen, the
 * box asking how far it opts in. `Later` and Escape put an account off until
 * the page is loaded again; like the other shell boxes it waits while another
 * modal holds the keyboard.
 */

import { useEffect, useState } from 'react';
import type { JSX } from 'react';

import { focusCommandLine } from './commandLineFocus';
import { ConsentDialog } from './ConsentDialog';
import type { StoredAccount } from '../accounts/accountStore';
import { consentOf } from '../state/connectedConsent';
import { type ChosenConsent, saveConnectedConsent } from '../state/connectedConsentSave';
import { activeAccount, sessionHasFeature } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** Props of {@link ConsentAsk}. */
type ConsentAskProps = {
  readonly account: StoredAccount;
  readonly onLater: () => void;
};

/** The question for one account: it saves the choice and keeps the server's answer. */
function ConsentAsk({ account, onLater }: ConsentAskProps): JSX.Element {
  const dispatch = useAppDispatch();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A box that closes over a page nothing was focused on has no field to give focus back to.
  useEffect(
    () => () => {
      focusCommandLine();
    },
    [],
  );

  async function save(consent: ChosenConsent): Promise<void> {
    setSaving(true);
    setError(null);
    const failure = await saveConnectedConsent(account, consent, dispatch);
    setSaving(false);
    setError(failure);
  }

  return (
    <ConsentDialog
      error={error}
      handle={`@${account.handle}`}
      onLater={onLater}
      onSave={(consent) => {
        void save(consent);
      }}
      saving={saving}
    />
  );
}

/** The consent question for the active account, or null. */
export function useConsentDialog(otherModalOpen: boolean): JSX.Element | null {
  const state = useAppState();
  const [later, setLater] = useState<ReadonlySet<string>>(() => new Set());
  const account = activeAccount(state);
  if (
    otherModalOpen ||
    account === null ||
    later.has(account.key) ||
    consentOf(state, account.key) !== null ||
    !sessionHasFeature(state, account.key, 'connectedTimeline')
  ) {
    return null;
  }
  return (
    <ConsentAsk
      account={account}
      key={account.key}
      onLater={() => {
        setLater((keys) => new Set(keys).add(account.key));
      }}
    />
  );
}
