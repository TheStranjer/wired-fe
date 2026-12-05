/**
 * A signed-in desk with windows already holding a post, as the automatic
 * catch-up tests need them (decision 21): only a loaded buffer with something
 * in it is ever asked.
 */

import { A_ACCOUNT, feedState } from './feedWindow';
import { status } from './fixtures';
import type { AppState } from '../state/appState';
import type { Feeds } from '../state/feeds';
import { appReducer } from '../state/reducer';
import { STATUS_WINDOW_ID, type WindowRef, windowId } from '../windows/model';

/** Account A's home window. */
export const A_HOME_REF: WindowRef = { kind: 'home', accountKey: A_ACCOUNT.key, target: null };
export const A_HOME_WINDOW = windowId(A_HOME_REF);

/** {@link state} with post `1` in window {@link id}, loaded. */
function filled(state: AppState, id: string): AppState {
  const posted = appReducer(state, {
    type: 'statuses',
    windowId: id,
    statuses: [status('1')],
    where: 'newer',
  });
  return appReducer(posted, { type: 'load', windowId: id, load: 'loaded' });
}

/** {@link refs} opened over accounts A and B, each holding a post, with only window 1 on screen. */
export function catchUpDesk(refs: readonly WindowRef[], feeds: Feeds = []): AppState {
  const signed = appReducer(feedState(feeds, null), {
    type: 'windows',
    action: { type: 'close', id: 'feed:-:-' },
  });
  const opened = refs.reduce((state, ref) => {
    const next = appReducer(state, {
      type: 'windows',
      action: { type: 'open', ref, title: ref.kind },
    });
    return filled(next, windowId(ref));
  }, signed);
  return appReducer(opened, {
    type: 'windows',
    action: { type: 'activate', id: STATUS_WINDOW_ID },
  });
}
