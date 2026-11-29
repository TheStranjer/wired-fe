/**
 * A command context for the Matrix presence commands (`/away`, `/back`): lain
 * signed in (or not) on an instance with or without the `matrix` capability,
 * with or without a Matrix identity stored for her. Every callback is a stub.
 */
import { fakeCommandContext } from './commandContext';
import { IDENTITY, MATRIX_PROFILE } from './matrixSession';
import { ORIGIN } from './refreshHarness';
import type { StoredAccount } from '../accounts/accountStore';
import type { CommandContext } from '../commands/types';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';

/** Lain's key. */
export const LAIN_KEY = `${ORIGIN}#1`;

/** What the context is built from. */
export type PresenceSetup = {
  /** Whether lain is signed in at all. */
  readonly signedIn: boolean;
  /** Whether her instance carries the `matrix` capability. */
  readonly capability: boolean;
  /** Whether she has a Matrix identity stored. */
  readonly identity: boolean;
};

/** A context for {@link setup}. */
export function presenceContext(setup: PresenceSetup): CommandContext {
  const lain: StoredAccount = {
    key: LAIN_KEY,
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'token',
    refreshToken: null,
    expiresAt: null,
    matrix: setup.identity ? IDENTITY : null,
  };
  const base = initialAppState();
  const signedIn = setup.signedIn
    ? appReducer(base, { type: 'accounts', accounts: [lain], activeKey: lain.key })
    : base;
  const profile = {
    ...MATRIX_PROFILE,
    capabilities: {
      ...MATRIX_PROFILE.capabilities,
      matrix: setup.capability ? MATRIX_PROFILE.capabilities.matrix : null,
    },
  };
  const state = appReducer(signedIn, { type: 'profile', profile });
  return fakeCommandContext({ state, windows: state.windows });
}
