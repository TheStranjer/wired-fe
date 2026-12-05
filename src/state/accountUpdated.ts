/**
 * The `accountUpdated` action: a signed-in account saved its profile. The
 * profile is remembered for the windows that fetched theirs earlier (the whois
 * block), and every scrollback and feed takes the new name and pictures
 * (./bufferAccount).
 */

import type { AppState } from './appState';
import { bufferWithProfile } from './bufferAccount';
import type { Account } from '../api/schemas/account';

/** The instance answered an update with {@link account}. */
export type AccountUpdatedAction = {
  readonly type: 'accountUpdated';
  readonly account: Account;
};

/** The state with the saved profile remembered and shown everywhere. */
export function accountUpdatedReducer(state: AppState, action: AccountUpdatedAction): AppState {
  const { account } = action;
  const buffers = new Map(
    [...state.buffers].map(([id, buffer]) => [id, bufferWithProfile(buffer, account)]),
  );
  return {
    ...state,
    buffers,
    savedProfiles: new Map(state.savedProfiles).set(account.url, account),
  };
}
