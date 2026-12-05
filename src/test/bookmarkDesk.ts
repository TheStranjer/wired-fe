/**
 * The desk the bookmark tests share (WFE-464): lain and bob signed in, each
 * with a bookmarks window, and lain's home, all three showing posts 1 and 2.
 * Built with the real reducer. Test wiring only; no assertion lives here.
 */
import { status } from './fixtures';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { type AppState, initialAppState } from '../state/appState';
import { bookmarksWindowOpen } from '../state/bookmarksWindow';
import type { BufferLoad } from '../state/buffer';
import { homeWindowOpen } from '../state/homeWindow';
import { appReducer } from '../state/reducer';
import { windowId } from '../windows/model';

const ORIGIN = 'https://wired.example';

/** A signed-in account on {@link ORIGIN}. */
function account(id: string, name: string): StoredAccount {
  return {
    key: accountKey(ORIGIN, id),
    origin: ORIGIN,
    accountId: id,
    handle: `${name}@wired.example`,
    token: `token-${name}`,
    refreshToken: null,
    expiresAt: null,
  };
}

/** The active account, and the other one. */
export const LAIN = account('1', 'lain');
export const BOB = account('2', 'bob');

/** The signed-in state with nothing open: lain active. */
export function signedInBoth(): AppState {
  return appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [LAIN, BOB],
    activeKey: LAIN.key,
  });
}

/** The three windows, their lists standing at {@link load}. */
export function deskStart(load: BufferLoad): AppState {
  const opens = [
    bookmarksWindowOpen(LAIN),
    bookmarksWindowOpen(BOB),
    homeWindowOpen(LAIN, LAIN.key),
  ];
  return opens.reduce((state, action) => {
    const id = windowId(action.ref);
    const opened = appReducer(state, { type: 'windows', action });
    const filled = appReducer(opened, {
      type: 'statuses',
      windowId: id,
      statuses: [status('2', { bookmarked: true }), status('1', { bookmarked: true })],
      where: 'newer',
    });
    return appReducer(filled, { type: 'load', windowId: id, load });
  }, signedInBoth());
}
