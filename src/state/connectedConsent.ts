/**
 * What the app knows about each account's Connected consent (decision 28): in
 * memory, read once per page load and kept current by `/discover`. `off` hides
 * the Connected commands. An account that signs out takes its entry with it.
 */
import type { AppState } from './appState';
import type { StoredAccount } from '../accounts/accountStore';
import type { ConnectedConsent } from '../api/schemas/connectedPreferences';

/** Each signed-in account's Connected consent: absent while unknown, null when never chosen. */
export type ConnectedConsentState = ReadonlyMap<string, ConnectedConsent | null>;

/** The server said where an account stands on consent. */
export type ConnectedConsentAction = {
  readonly type: 'connectedConsent';
  readonly accountKey: string;
  readonly consent: ConnectedConsent | null;
};

/** {@link state} with the account's consent set; the same state when it already is that. */
export function connectedConsentReducer(
  state: AppState,
  { accountKey, consent }: ConnectedConsentAction,
): AppState {
  return state.connectedConsent.get(accountKey) === consent
    ? state
    : { ...state, connectedConsent: new Map(state.connectedConsent).set(accountKey, consent) };
}

/** {@link accountKey}'s consent: undefined while unknown. */
export function consentOf(
  state: AppState,
  accountKey: string | null,
): ConnectedConsent | null | undefined {
  return accountKey === null ? undefined : state.connectedConsent.get(accountKey);
}

/** {@link state} without the consent of accounts no longer signed in; the same state when none left. */
export function keptConsent<
  S extends {
    readonly accounts: readonly StoredAccount[];
    readonly connectedConsent: ConnectedConsentState;
  },
>(state: S): S {
  const keys = new Set(state.accounts.map((account) => account.key));
  const kept = [...state.connectedConsent].filter(([key]) => keys.has(key));
  return kept.length === state.connectedConsent.size
    ? state
    : { ...state, connectedConsent: new Map(kept) };
}
