/**
 * Tests for the unread counts as state (decision 22): a page's count, streamed
 * arrivals, a moved place, open streams and signing out.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { type AppAction, appReducer } from './reducer';
import { pageCounted, serverCounted } from './unreadCounts';
import { accountOn, signedInOn } from '../test/backendSessions';

const LAIN = accountOn('https://wired.example', 'lain');
const KEY = LAIN.key;

/** `lain` signed in, then `actions`. */
function after(...actions: readonly AppAction[]): AppState {
  return [...signedInOn(LAIN, null), ...actions].reduce(appReducer, initialAppState());
}

/** The ids `n` down to 1. */
function ids(n: number): readonly string[] {
  return Array.from({ length: n }, (_value, index) => String(n - index));
}

const PAGE: AppAction = {
  type: 'unreadCounted',
  accountKey: KEY,
  unread: pageCounted(['12', '11', '10'], '10'),
};

describe(pageCounted, () => {
  it('counts the ids newer than the place, a longer id being newer', () => {
    expect(pageCounted(['100', '99', '98'], '99')).toStrictEqual({
      source: 'page',
      count: 1,
      capped: false,
      ids: ['100'],
    });
  });

  it('is capped when all 40 are newer, and not when one is not', () => {
    expect(pageCounted(ids(40), undefined)).toMatchObject({ count: 40, capped: true });
    expect(pageCounted(ids(40), '1')).toMatchObject({ count: 39, capped: false });
  });
});

describe('unread counts in the app state', () => {
  it('adds one for an arrival, once per notification', () => {
    const arrival: AppAction = { type: 'unreadArrived', accountKey: KEY, id: '13' };
    const state = after(PAGE, arrival);

    expect(state.unread.get(KEY)).toMatchObject({ count: 3, ids: ['12', '11', '13'] });
    expect(appReducer(state, arrival)).toBe(state);
  });

  it('adds nothing to an account not counted yet', () => {
    const state = after();

    expect(appReducer(state, { type: 'unreadArrived', accountKey: KEY, id: '13' })).toBe(state);
  });

  it('recounts a page as the place moves', () => {
    const read: AppAction = { type: 'unreadRead', accountKey: KEY, place: '11' };
    const state = after(PAGE, read);

    expect(state.unread.get(KEY)).toMatchObject({ count: 1, capped: false, ids: ['12'] });
    expect(appReducer(state, read)).toBe(state);
  });

  it('leaves a server count to the server', () => {
    const state = after({
      type: 'unreadCounted',
      accountKey: KEY,
      unread: serverCounted('server', 7),
    });

    expect(appReducer(state, { type: 'unreadRead', accountKey: KEY, place: '99' })).toBe(state);
  });

  it('notes which streams are open', () => {
    const open: AppAction = { type: 'streamStatus', accountKey: KEY, open: true };
    const state = after(open);

    expect(state.streaming).toStrictEqual(new Set([KEY]));
    expect(appReducer(state, open)).toBe(state);
    expect(appReducer(state, { ...open, open: false }).streaming).toStrictEqual(new Set());
  });

  it('forgets the count and stream of an account that signs out', () => {
    const state = after(PAGE, { type: 'streamStatus', accountKey: KEY, open: true });
    const out = appReducer(state, { type: 'accounts', accounts: [], activeKey: null });

    expect(out.unread.size).toBe(0);
    expect(out.streaming.size).toBe(0);
  });
});
