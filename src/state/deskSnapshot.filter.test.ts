/** Tests that a notifications window's filter is part of the saved desk (decision 17). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { DeskSnapshotSchema } from './deskSchema';
import { fromSnapshot, toSnapshot } from './deskSnapshot';
import { notificationFilterOf } from './notificationFilter';
import { type AppAction, appReducer } from './reducer';
import { accountOn, signedInOn } from '../test/backendSessions';
import { type WindowRef, windowId } from '../windows/model';

const ACCOUNT = accountOn('https://wired.example', 'lain');
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const WINDOW = windowId(NOTIFS);

const OPEN: readonly AppAction[] = [
  ...signedInOn(ACCOUNT, null),
  { type: 'windows', action: { type: 'open', ref: NOTIFS, title: 'notifs' } },
];

/** The filter the window has after a desk of {@link actions} is saved, edited and restored. */
function restored(
  actions: readonly AppAction[],
  edit: (json: string) => string = (json) => json,
): string {
  const state = actions.reduce(appReducer, initialAppState());
  const json = edit(JSON.stringify(toSnapshot(state, 1)));
  const desk = fromSnapshot(v.parse(DeskSnapshotSchema, JSON.parse(json)), [ACCOUNT]);
  return notificationFilterOf({ ...state, ...desk }, WINDOW);
}

const FILTERED: readonly AppAction[] = [
  ...OPEN,
  { type: 'windows', action: { type: 'setFilter', id: WINDOW, filter: 'polls' } },
];

describe('the filter in a desk snapshot', () => {
  it('survives a round-trip', () => {
    expect(restored(FILTERED)).toBe('polls');
  });

  it('is all for a window saved without one', () => {
    expect(restored(OPEN)).toBe('all');
  });

  it('is all for a word this version does not know, keeping the desk', () => {
    expect(restored(FILTERED, (json) => json.replace('"polls"', '"later"'))).toBe('all');
  });
});
