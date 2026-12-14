/**
 * Tests for the Connected consent slice: setting it, the same state back when
 * nothing changes, reading it, and dropping it when the account signs out.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { consentOf } from './connectedConsent';
import { type AppAction, appReducer } from './reducer';
import { accountOn } from '../test/backendSessions';

const LAIN = accountOn('https://wired.example', 'lain');
const BOB = accountOn('https://wired.example', 'bob');

/** Signs exactly {@link accounts} in. */
function signIn(...accounts: readonly (typeof LAIN)[]): AppAction {
  return { type: 'accounts', accounts, activeKey: accounts[0]?.key ?? null };
}

/** {@link state} with {@link account}'s consent read as {@link consent}. */
function read(state: AppState, account: typeof LAIN, consent: 'off' | null): AppState {
  return appReducer(state, { type: 'connectedConsent', accountKey: account.key, consent });
}

const BOTH = appReducer(initialAppState(), signIn(LAIN, BOB));

describe(consentOf, () => {
  it('is undefined while unknown and without an account', () => {
    expect(consentOf(BOTH, LAIN.key)).toBeUndefined();
    expect(consentOf(BOTH, null)).toBeUndefined();
  });

  it.each(['off' as const, null])('is %j once read', (consent) => {
    expect(consentOf(read(BOTH, LAIN, consent), LAIN.key)).toBe(consent);
  });

  it('hands back the same state when the value is unchanged', () => {
    const state = read(BOTH, LAIN, null);

    expect(read(state, LAIN, null)).toBe(state);
  });

  it('drops the consent of an account that signs out, and only that one', () => {
    const state = read(read(BOTH, LAIN, 'off'), BOB, null);

    const after = appReducer(state, signIn(LAIN));

    expect([...after.connectedConsent]).toStrictEqual([[LAIN.key, 'off']]);
  });

  it('keeps the map while every account with an entry stays', () => {
    const state = read(BOTH, LAIN, 'off');

    const after = appReducer(state, signIn(BOB, LAIN));

    expect(after.connectedConsent).toBe(state.connectedConsent);
  });
});
