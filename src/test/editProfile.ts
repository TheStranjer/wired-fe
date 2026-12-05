/**
 * The session the edit-profile tests share (AGENTS.md "Testing"): lain signed
 * in on a Wired instance with their editor open, and the instance's answer to
 * `verify_credentials`, built from the recorded Wired fixture.
 */
import { HttpResponse, http } from 'msw';

import { server } from './server';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import wired from '../api/fixtures/profile/wired.json';
import { initialAppState, type AppState } from '../state/appState';
import { editProfileWindowOpen } from '../state/editProfileWindow';
import { type AppAction, appReducer } from '../state/reducer';
import { windowId } from '../windows/model';

/** The instance. */
export const EDIT_ORIGIN = 'https://wired.example';

/** The signed-in account whose profile is edited. */
export const EDITOR: StoredAccount = {
  key: accountKey(EDIT_ORIGIN, '1'),
  origin: EDIT_ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The id of that account's editor window. */
export const EDITOR_WINDOW = windowId({
  kind: 'editProfile',
  accountKey: EDITOR.key,
  target: null,
});

/** The signed-in state with the editor open, moved on by {@link more}. */
export function editorState(more: readonly AppAction[] = []): AppState {
  const actions: readonly AppAction[] = [
    { type: 'accounts', accounts: [EDITOR], activeKey: EDITOR.key },
    { type: 'windows', action: editProfileWindowOpen(EDITOR) },
    ...more,
  ];
  return actions.reduce(appReducer, initialAppState());
}

/** Answer `verify_credentials` with the Wired fixture under {@link extras}. */
export function serveOwnProfile(extras: object = {}): void {
  server.use(
    http.get(`${EDIT_ORIGIN}/api/v1/accounts/verify_credentials`, () =>
      HttpResponse.json({ ...wired, ...extras }),
    ),
  );
}

/** Answer every update with {@link body} and {@link code}. */
export function serveUpdate(body: object, code = 200): void {
  server.use(
    http.patch(`${EDIT_ORIGIN}/api/v1/accounts/update_credentials`, () =>
      HttpResponse.json(body, { status: code }),
    ),
  );
}
