/** Tests that a profile window's tab is part of the saved desk (decision 17). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { DeskSnapshotSchema } from './deskSchema';
import { fromSnapshot, toSnapshot } from './deskSnapshot';
import { type AppAction, appReducer } from './reducer';
import { accountOn, signedInOn } from '../test/backendSessions';
import { type WindowRef, windowId } from '../windows/model';

const ACCOUNT = accountOn('https://wired.example', 'lain');
const PROFILE: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: '9' };
const WINDOW = windowId(PROFILE);

const OPEN: readonly AppAction[] = [
  ...signedInOn(ACCOUNT, null),
  { type: 'windows', action: { type: 'open', ref: PROFILE, title: '@nine' } },
];

const ON_MEDIA: readonly AppAction[] = [
  ...OPEN,
  { type: 'windows', action: { type: 'setTab', id: WINDOW, tab: 'media' } },
];

/** The tab the window has after a desk of {@link actions} is saved, edited and restored. */
function restored(
  actions: readonly AppAction[],
  edit: (json: string) => string = (json) => json,
): string | undefined {
  const state = actions.reduce(appReducer, initialAppState());
  const json = edit(JSON.stringify(toSnapshot(state, 1)));
  const desk = fromSnapshot(v.parse(DeskSnapshotSchema, JSON.parse(json)), [ACCOUNT]);
  return desk.windows.windows.find((win) => win.id === WINDOW)?.tab;
}

describe('the profile tab in a desk snapshot', () => {
  it('survives a round-trip', () => {
    expect(restored(ON_MEDIA)).toBe('media');
  });

  it('is absent, which is Posts, for a window saved without one', () => {
    expect(restored(OPEN)).toBeUndefined();
  });

  it('is posts for a word this version does not know, keeping the desk', () => {
    expect(restored(ON_MEDIA, (json) => json.replace('"media"', '"later"'))).toBe('posts');
  });
});
