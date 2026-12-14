/**
 * The desk the `/less` tests share (decision 28): lain's home, bob's Connected
 * window and lain's, the last of them in front, all showing the same posts.
 * Built with the real reducer. Test wiring only; no assertion lives here.
 */
import { BOB, LAIN, signedInBoth } from './bookmarkDesk';
import type { Status } from '../api/schemas/status';
import { accountWindowOpen } from '../state/accountWindow';
import type { AppState } from '../state/appState';
import { homeWindowOpen } from '../state/homeWindow';
import { appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { windowId } from '../windows/model';

const OPENS = [
  homeWindowOpen(LAIN, LAIN.key),
  accountWindowOpen('connected', BOB, LAIN.key),
  accountWindowOpen('connected', LAIN, LAIN.key),
] as const;

/** The three window ids, in the order they opened. */
export const [HOME_ID, BOB_CONNECTED_ID, LAIN_CONNECTED_ID] = [
  windowId(OPENS[0].ref),
  windowId(OPENS[1].ref),
  windowId(OPENS[2].ref),
];

/** The desk with every window showing {@link posts} (API order, newest first). */
export function connectedDesk(posts: readonly Status[]): AppState {
  return OPENS.reduce((state, action) => {
    const opened = appReducer(state, { type: 'windows', action });
    return appReducer(opened, {
      type: 'statuses',
      windowId: windowId(action.ref),
      statuses: posts,
      where: 'newer',
    });
  }, signedInBoth());
}

/** The keys of the lines the window under {@link id} holds. */
export function lineKeys(state: AppState, id: string): readonly string[] {
  return bufferFor(state, id).lines.map((line) => line.key);
}
