/**
 * The desk the new-posts tests (decision 21) start from: a signed-in account
 * whose loaded, focused home window holds one old post. The fixtures' posts are
 * lain's, so the account is somebody else unless a test says otherwise.
 */
import { status } from './fixtures';
import { LINE_SETTINGS } from './lineSettings';
import type { StoredAccount } from '../accounts/accountStore';
import { type AppState, initialAppState } from '../state/appState';
import { loadAction, statusesAction } from '../state/pageActions';
import { type AppAction, appReducer } from '../state/reducer';
import { type WindowRef, windowId } from '../windows/model';

const ORIGIN = 'https://wired.example';

/** The reader: not the author of the fixtures' posts. */
export const READER: StoredAccount = {
  key: `${ORIGIN}#me`,
  origin: ORIGIN,
  accountId: 'me',
  handle: 'me@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The reader's home window. */
const HOME: WindowRef = { kind: 'home', accountKey: READER.key, target: null };

/** The id of {@link HOME}. */
export const HOME_ID = windowId(HOME);

/** {@link state} with each of {@link actions} applied in order. */
export function after(state: AppState, ...actions: readonly AppAction[]): AppState {
  return actions.reduce(appReducer, state);
}

/** The loaded home window, focused, holding the post `old`; signed in as {@link account}. */
export function freshDesk(account: StoredAccount = READER): AppState {
  const ref: WindowRef = { ...HOME, accountKey: account.key };
  return after(
    initialAppState(LINE_SETTINGS),
    { type: 'accounts', accounts: [account], activeKey: account.key },
    { type: 'windows', action: { type: 'open', ref, title: 'home' } },
    statusesAction(windowId(ref), [status('old')], 'newer'),
    loadAction(windowId(ref), 'loaded'),
  );
}

/** Posts arriving at the bottom of the home window, newest first as served. */
export function arriving(...ids: readonly string[]): AppAction {
  return statusesAction(
    HOME_ID,
    ids.map((id) => status(id)),
    'newer',
  );
}

/** The tab hidden or left. */
export const LEFT: AppAction = { type: 'tabAttention', attended: false };

/** The reader back on the tab. */
export const BACK: AppAction = { type: 'tabAttention', attended: true };

/** The reader scrolled up in the home window. */
export const SCROLLED_UP: AppAction = { type: 'readerAway', windowId: HOME_ID, away: true };
