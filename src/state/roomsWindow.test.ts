/**
 * Tests for the room windows' transitions (WFE-368): the ref and title of the
 * rooms list and of a room's window, and `openRoomsList`, which places the
 * list in a split to the right unless a placement is given.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { resolvePlacement } from './placement';
import { appReducer } from './reducer';
import { openRoomsList, roomWindowOpen, roomsWindowOpen } from './roomsWindow';
import { DEFAULT_SETTINGS } from './settings';
import { activeDesktop } from '../windows/desktops';
import { panes } from '../windows/splitTree';

const ACCOUNT = 'https://wired.example#1';

describe(roomsWindowOpen, () => {
  it('names the account and no target', () => {
    expect(roomsWindowOpen(ACCOUNT)).toStrictEqual({
      type: 'open',
      ref: { kind: 'rooms', accountKey: ACCOUNT, target: null },
      title: 'rooms',
    });
  });
});

describe(roomWindowOpen, () => {
  it('targets the room id and takes the room name as its title', () => {
    expect(roomWindowOpen(ACCOUNT, '!a:x', 'general')).toStrictEqual({
      type: 'open',
      ref: { kind: 'room', accountKey: ACCOUNT, target: '!a:x' },
      title: 'general',
    });
  });
});

describe(openRoomsList, () => {
  it('splits to the right by default', () => {
    expect(openRoomsList(ACCOUNT)).toStrictEqual({
      type: 'openPlaced',
      action: roomsWindowOpen(ACCOUNT),
      placement: 'vsplit',
    });
  });

  it('places the list as asked', () => {
    expect(openRoomsList(ACCOUNT, 'float')).toMatchObject({ placement: 'float' });
  });

  it('shows the list in a second pane of the desktop', () => {
    const state = appReducer(initialAppState(), openRoomsList(ACCOUNT));

    const { tree } = activeDesktop(state.layout);
    const shown = tree === null ? [] : panes(tree).map((pane) => pane.windowId);

    expect(shown).toStrictEqual(['status', `rooms:${ACCOUNT}:-`]);
  });

  it('is what a plain open of the kind resolves to', () => {
    expect(resolvePlacement(DEFAULT_SETTINGS, 'rooms', null)).toBe('vsplit');
  });
});
