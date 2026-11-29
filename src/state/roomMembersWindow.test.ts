/**
 * Tests for the `roomMembers` window kind's state side (WFE-379): the open
 * transition titled by the room's name (or its id before `/sync` delivers
 * it), which windows are about a room, and the room a window is about once
 * `/sync` has delivered it.
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { loadedRoom, roomMembersOpen, roomOfWindow } from './roomMembersWindow';
import { MEMBERS_WINDOW, membersDesk } from '../test/roomMembersDesk';
import { ACCOUNT, ROOM_ID, ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../test/roomWindow';
import type { WindowRef, WindowState } from '../windows/model';

const TARGET = { accountKey: ACCOUNT.key, roomId: ROOM_ID };

/** A window showing {@link ref}. */
function windowOf(ref: WindowRef): WindowState {
  return { id: 'w', title: 'w', ref, unread: 0, highlight: false, display: {} };
}

/** The window of {@link id} in {@link state}'s window list. */
function find(state: AppState, id: string): WindowState {
  const win = state.windows.windows.find((candidate) => candidate.id === id);
  if (win === undefined) {
    throw new Error('no window');
  }
  return win;
}

describe(roomMembersOpen, () => {
  it('opens the members window of the room, titled by the name the room has', () => {
    const state = roomDesk(
      roomSync({ state: [stateEvent('$n', 'm.room.name', { name: 'the wired' })] }),
    );

    expect(roomMembersOpen(state, TARGET)).toStrictEqual({
      type: 'open',
      ref: { kind: 'roomMembers', accountKey: ACCOUNT.key, target: ROOM_ID },
      title: 'members:the wired',
    });
  });

  it('titles the window by the room id until the room is synced', () => {
    expect(roomMembersOpen(roomDesk(), TARGET).title).toBe(`members:${ROOM_ID}`);
  });
});

describe(roomOfWindow, () => {
  it('names the room of a room window and of its members window', () => {
    const state = membersDesk(roomSync({}));

    expect(roomOfWindow(find(state, ROOM_WINDOW))).toStrictEqual(TARGET);
    expect(roomOfWindow(find(state, MEMBERS_WINDOW))).toStrictEqual(TARGET);
  });

  it.each([
    ['another kind', { kind: 'home', accountKey: ACCOUNT.key, target: ROOM_ID }],
    ['no account', { kind: 'room', accountKey: null, target: ROOM_ID }],
    ['no target', { kind: 'room', accountKey: ACCOUNT.key, target: null }],
  ] as const)('names no room for a window with %s', (_why, ref) => {
    expect(roomOfWindow(windowOf(ref))).toBeNull();
  });
});

describe(loadedRoom, () => {
  it('gives the room, its target and the presence of the account once /sync delivered it', () => {
    const state = membersDesk(roomSync({}));

    const loaded = loadedRoom(state, find(state, MEMBERS_WINDOW));

    expect(loaded?.target).toStrictEqual(TARGET);
    expect(loaded?.room.state.roomId).toBe(ROOM_ID);
    expect(loaded?.presence.size).toBe(0);
  });

  it('gives nothing for a room that is not delivered, an account with no Matrix state, or a window about no room', () => {
    const unsynced = membersDesk();
    const other = roomDesk(roomSync({}));
    const elsewhere = windowOf({ kind: 'room', accountKey: ACCOUNT.key, target: '!other:x' });

    expect(loadedRoom(unsynced, find(unsynced, MEMBERS_WINDOW))).toBeNull();
    expect(loadedRoom(other, elsewhere)).toBeNull();
    expect(
      loadedRoom(other, windowOf({ kind: 'home', accountKey: null, target: null })),
    ).toBeNull();
  });
});
