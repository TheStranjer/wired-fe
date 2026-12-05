/**
 * Learns each signed-in account's posting language (WFE-467): once the session
 * has started, every account is asked once per token for its `source.language`,
 * and the answer goes into the app state, in memory, where a new post takes its
 * default from (src/state/postLanguage). A refusal is left at that: the UI
 * language stands in, and a refreshed token is asked again.
 */

import { useEffect, useRef } from 'react';

import type { StoredAccount } from '../accounts/accountStore';
import { postingPreference } from '../api/endpoints/postingPreference';
import { useAppDispatch, useAppState } from '../state/StateContext';

/** Asks the instances once {@link ready}, for each account not yet asked with its token. */
export function usePostLanguagePreferences(ready: boolean): void {
  const dispatch = useAppDispatch();
  const { accounts } = useAppState();
  const askedRef = useRef(new Set<string>());

  useEffect(() => {
    if (!ready) {
      return;
    }
    const ask = async (account: StoredAccount): Promise<void> => {
      const answer = await postingPreference(account);
      if (answer.ok && answer.value !== null) {
        const language = answer.value;
        dispatch({ type: 'postLanguagePreferred', accountKey: account.key, language });
      }
    };
    for (const account of accounts) {
      if (!askedRef.current.has(account.token)) {
        askedRef.current.add(account.token);
        void ask(account);
      }
    }
  }, [ready, accounts, dispatch]);
}
