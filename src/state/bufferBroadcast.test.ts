/**
 * Tests for how a bookmark toggle reaches bookmarks windows: an unbookmarked
 * post leaves the account's own, a bookmarked one joins at the bottom once the
 * list has loaded, other accounts' windows and other kinds are left alone, and
 * an edit that names nobody moves no line.
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { bookmarksWindowOpen } from './bookmarksWindow';
import { statusUpdatedAction } from './bufferBroadcast';
import { homeWindowOpen } from './homeWindow';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import type { Status } from '../api/schemas/status';
import { BOB, LAIN, deskStart } from '../test/bookmarkDesk';
import { status } from '../test/fixtures';
import { windowId } from '../windows/model';

const MINE = windowId(bookmarksWindowOpen(LAIN).ref);
const THEIRS = windowId(bookmarksWindowOpen(BOB).ref);
const HOME = windowId(homeWindowOpen(LAIN, LAIN.key).ref);

/** The posts the line keys of window {@link id} show, top to bottom. */
function shown(state: AppState, id: string): readonly string[] {
  return bufferFor(state, id).lines.map((line) => line.key);
}

/** {@link state} after the toggle of {@link account} answered {@link answered}. */
function toggled(state: AppState, answered: Status, account: string | null = LAIN.key): AppState {
  return appReducer(state, statusUpdatedAction(answered, account));
}

describe('a bookmark toggle', () => {
  it('takes an unbookmarked post out of the account’s own bookmarks only', () => {
    const next = toggled(deskStart('loaded'), status('2', { bookmarked: false }));

    expect(shown(next, MINE)).toStrictEqual(['post:1']);
    expect(shown(next, THEIRS)).toStrictEqual(['post:1', 'post:2']);
    expect(shown(next, HOME)).toStrictEqual(['post:1', 'post:2']);
  });

  it('adds a bookmarked post at the bottom of the account’s own bookmarks only', () => {
    const next = toggled(deskStart('loaded'), status('0', { bookmarked: true }));

    expect(shown(next, MINE)).toStrictEqual(['post:1', 'post:2', 'post:0']);
    expect(shown(next, THEIRS)).toStrictEqual(['post:1', 'post:2']);
    expect(shown(next, HOME)).toStrictEqual(['post:1', 'post:2']);
  });

  it('adds nothing to a list that has not loaded, so its first page keeps its order', () => {
    const start = deskStart('idle');

    const next = toggled(start, status('0', { bookmarked: true }));

    expect(next).toBe(start);
  });

  it('keeps one line for a post the list already shows', () => {
    const next = toggled(deskStart('loaded'), status('1', { bookmarked: true }));

    expect(shown(next, MINE)).toStrictEqual(['post:1', 'post:2']);
  });

  it('moves no line for an edit that names no account', () => {
    const next = toggled(deskStart('loaded'), status('2', { bookmarked: false }), null);

    expect(shown(next, MINE)).toStrictEqual(['post:1', 'post:2']);
  });
});
