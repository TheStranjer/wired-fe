/**
 * The session the scrobble tests share (AGENTS.md "Testing"): lain signed in
 * on a Wired instance with their scrobble window open, and the instance's
 * answer to a posted listen.
 */
import { HttpResponse, http } from 'msw';

import { signedInOn } from './backendSessions';
import { server } from './server';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import wired from '../api/fixtures/scrobbles/wired.json';
import { initialAppState, type AppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { scrobbleWindowOpen } from '../state/scrobbleWindow';
import { windowId } from '../windows/model';

/** The instance. */
export const SCROBBLE_ORIGIN = 'https://wired.example';

/** Where a listen is posted. */
export const SCROBBLE_URL = `${SCROBBLE_ORIGIN}/api/v1/pleroma/scrobble`;

/** The signed-in listener. */
export const LISTENER: StoredAccount = {
  key: accountKey(SCROBBLE_ORIGIN, '1'),
  origin: SCROBBLE_ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The id of the listener's scrobble window. */
export const SCROBBLE_WINDOW = windowId(scrobbleWindowOpen(LISTENER).ref);

/**
 * The listener signed in on an instance detected as `capabilities`, their
 * scrobble window open, moved on by {@link more}.
 */
export function scrobbleState(
  capabilities: Parameters<typeof signedInOn>[1],
  more: readonly AppAction[] = [],
): AppState {
  const actions: readonly AppAction[] = [
    ...signedInOn(LISTENER, capabilities),
    { type: 'windows', action: scrobbleWindowOpen(LISTENER) },
    ...more,
  ];
  return actions.reduce(appReducer, initialAppState());
}

/**
 * Answer every posted listen with {@link code} and {@link body} (the recorded
 * listen unless told otherwise); the bodies sent are collected in the answer.
 */
export function serveScrobble(body: object = wired[0] ?? {}, code = 200): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.post(SCROBBLE_URL, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(body, { status: code });
    }),
  );
  return sent;
}
