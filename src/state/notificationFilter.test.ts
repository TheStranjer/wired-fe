/**
 * Tests for a notifications window's filter in the app state: which one is in
 * force, which are offered, what the list asks for, and `relist`.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, initialAppState } from './appState';
import { appendSystem, EMPTY_BUFFER } from './buffer';
import {
  UNFILTERED_KEY,
  listKeyOf,
  notificationFilterOf,
  notificationFiltersFor,
  notificationsQueryFor,
} from './notificationFilter';
import { type AppAction, appReducer } from './reducer';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import type { NotificationFilter } from '../lib/notificationFilter';
import { accountOn, signedInOn } from '../test/backendSessions';
import { type WindowRef, windowId } from '../windows/model';

const ACCOUNT = accountOn('https://wired.example', 'lain');
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const WINDOW = windowId(NOTIFS);

/** A session on {@link capabilities} with the notifications window filtered by {@link filter}. */
function session(
  capabilities: ReturnType<typeof capabilitiesOn> | null,
  filter?: NotificationFilter,
): AppState {
  const actions: AppAction[] = [
    ...signedInOn(ACCOUNT, capabilities),
    { type: 'windows', action: { type: 'open', ref: NOTIFS, title: 'notifs' } },
  ];
  if (filter !== undefined) {
    actions.push({ type: 'windows', action: { type: 'setFilter', id: WINDOW, filter } });
  }
  return actions.reduce(appReducer, initialAppState());
}

describe('the filter in force', () => {
  it('is all for a window without one, or no window at all', () => {
    expect(notificationFilterOf(session(null), WINDOW)).toBe('all');
    expect(notificationFilterOf(session(null), 'nowhere')).toBe('all');
  });

  it('offers reactions only with the flag', () => {
    const wired = session(capabilitiesOn('wired', ['emojiReactions']));
    const mastodon = session(capabilitiesOn('mastodon', []));

    expect(notificationFiltersFor(wired, WINDOW)).toContain('reactions');
    expect(notificationFiltersFor(mastodon, WINDOW)).not.toContain('reactions');
  });

  it('reads reactions as all where the instance is known to lack them', () => {
    const lacking = session(capabilitiesOn('mastodon', []), 'reactions');
    const unknown = session(null, 'reactions');

    expect(notificationFilterOf(lacking, WINDOW)).toBe('all');
    expect(notificationFilterOf(unknown, WINDOW)).toBe('reactions');
    expect(notificationFiltersFor(unknown, WINDOW)).toContain('reactions');
  });

  it('asks in the backend’s dialect', () => {
    const pleroma = session(capabilitiesOn('pleroma', []), 'boosts');

    expect(notificationsQueryFor(pleroma, WINDOW)).toStrictEqual({ includeTypes: ['reblog'] });
    expect(notificationsQueryFor(session(null, 'boosts'), WINDOW)).toStrictEqual({
      types: ['reblog'],
    });
    expect(listKeyOf(notificationsQueryFor(session(null), WINDOW))).toBe(UNFILTERED_KEY);
  });
});

describe('relist', () => {
  const line = { date: new Date(0), level: 'info', text: 'old' } as const;

  /** A session whose notifications buffer holds one line and has asked for older ones. */
  function filled(): AppState {
    const state = session(null);
    const buffer = { ...appendSystem(EMPTY_BUFFER, line, 1), olderRequests: 2 };
    return { ...state, buffers: new Map(state.buffers).set(WINDOW, buffer) };
  }

  it('empties the scrollback for another list', () => {
    const next = appReducer(filled(), { type: 'relist', windowId: WINDOW, listKey: 'other' });

    expect(next.buffers.get(WINDOW)).toMatchObject({
      lines: [],
      load: 'idle',
      olderRequests: 0,
      listKey: 'other',
    });
  });

  it('changes nothing for the list already held, or a window that is not there', () => {
    const state = filled();

    expect(appReducer(state, { type: 'relist', windowId: WINDOW, listKey: UNFILTERED_KEY })).toBe(
      state,
    );
    expect(appReducer(state, { type: 'relist', windowId: 'nowhere', listKey: 'x' })).toBe(state);
  });
});
