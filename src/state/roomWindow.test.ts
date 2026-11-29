/**
 * Tests for the room window's state side (WFE-367): `openRoom` opens the
 * window of a room as the account and places it by every placement through
 * `openPlaced`, a room already open keeps its window, and the room, the user
 * id and the media connection of a window are read from the app state.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appReducer } from './reducer';
import { matrixMediaSession, matrixUserId, openRoom, roomOf } from './roomWindow';
import { activeDesktop } from './selectors';
import { ACCOUNT, ROOM_ID, ROOM_WINDOW, roomDesk, roomSync, textEvent } from '../test/roomWindow';
import { shownPanes } from '../windows/desktopPanes';
import { focusedWindowId } from '../windows/desktops';
import type { WindowState } from '../windows/model';

/** The state with lain signed in and nothing open but the status window. */
function signedIn(): ReturnType<typeof initialAppState> {
  return appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
}

/** The window ids the active desktop shows. */
function shown(state: ReturnType<typeof initialAppState>): readonly string[] {
  return shownPanes(activeDesktop(state)).map((pane) => pane.windowId);
}

/** A window of {@link kind} with the given account and target. */
function windowOf(
  kind: WindowState['ref']['kind'],
  accountKey: string | null,
  target: string | null,
): WindowState {
  return {
    id: 'w',
    ref: { kind, accountKey, target },
    title: 'w',
    unread: 0,
    highlight: false,
    display: {},
  };
}

describe(openRoom, () => {
  it('opens the room window as the account, titled by the room id until its name is known', () => {
    const state = appReducer(signedIn(), openRoom(ACCOUNT.key, ROOM_ID, 'here'));

    const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);

    expect(win?.ref).toStrictEqual({ kind: 'room', accountKey: ACCOUNT.key, target: ROOM_ID });
    expect(win?.title).toBe(ROOM_ID);
    expect(state.windows.activeId).toBe(ROOM_WINDOW);
    expect(focusedWindowId(state.layout)).toBe(ROOM_WINDOW);
  });

  it('shows the window in a new pane beside the focused one for vsplit', () => {
    const state = appReducer(signedIn(), openRoom(ACCOUNT.key, ROOM_ID, 'vsplit'));

    expect(shown(state)).toStrictEqual(['status', ROOM_WINDOW]);
  });

  it('shows the window in a float for float', () => {
    const state = appReducer(signedIn(), openRoom(ACCOUNT.key, ROOM_ID, 'float'));

    expect(activeDesktop(state).floats.map((float) => float.windowId)).toStrictEqual([ROOM_WINDOW]);
  });

  it('lists the window without showing or focusing it for hidden', () => {
    const state = appReducer(signedIn(), openRoom(ACCOUNT.key, ROOM_ID, 'hidden'));

    expect(state.windows.windows.map((win) => win.id)).toContain(ROOM_WINDOW);
    expect(shown(state)).toStrictEqual(['status']);
    expect(state.windows.activeId).toBe('status');
  });

  it('keeps the window of a room that is already open and only shows it again', () => {
    const open = appReducer(signedIn(), openRoom(ACCOUNT.key, ROOM_ID, 'hidden'));

    const again = appReducer(open, openRoom(ACCOUNT.key, ROOM_ID, 'here'));

    expect(again.windows.windows).toHaveLength(2);
    expect(again.windows.activeId).toBe(ROOM_WINDOW);
  });
});

describe(roomOf, () => {
  it('is the room the sync engine delivered', () => {
    const state = roomDesk(roomSync({ timeline: [textEvent('$1', 'hi')] }));
    const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);

    expect(win === undefined ? null : roomOf(state, win)?.timeline.events).toStrictEqual(['$1']);
  });

  it('is null for a room no sync has named yet', () => {
    const state = roomDesk();
    const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);

    expect(win === undefined ? 'no window' : roomOf(state, win)).toBeNull();
  });

  it('is null for a window that is not a room window, has no account or has no target', () => {
    const state = roomDesk(roomSync({}));

    expect(roomOf(state, windowOf('dm', ACCOUNT.key, ROOM_ID))).toBeNull();
    expect(roomOf(state, windowOf('room', null, ROOM_ID))).toBeNull();
    expect(roomOf(state, windowOf('room', ACCOUNT.key, null))).toBeNull();
  });
});

describe(matrixUserId, () => {
  it('is the account Matrix user id, or empty for an account that has none', () => {
    const state = roomDesk();

    expect(matrixUserId(state, ACCOUNT.key)).toBe('@lain:wired.example');
    expect(matrixUserId(state, 'unknown')).toBe('');
    expect(matrixUserId(state, null)).toBe('');
  });
});

describe(matrixMediaSession, () => {
  it('is the homeserver and the account token', () => {
    expect(matrixMediaSession(roomDesk(), ACCOUNT.key)).toStrictEqual({
      baseUrl: 'https://wired.example',
      token: 'never-logged',
    });
  });

  it('is null for an account that is not signed in or whose instance has no Matrix', () => {
    expect(matrixMediaSession(roomDesk(), 'unknown')).toBeNull();
    expect(matrixMediaSession(signedIn(), ACCOUNT.key)).toBeNull();
  });
});
