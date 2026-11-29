/**
 * Tests that a room window's unread counts reach the status line (WFE-377): a
 * hidden room window the server says holds 3 unread, one of them a mention,
 * is an entry with that count and a highlight.
 */
import { describe, expect, it } from 'vitest';

import { statusEntries } from './statusEntries';
import { appReducer } from '../state/reducer';
import { openRoom } from '../state/roomWindow';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, roomSynced, textEvent } from '../test/roomWindow';

describe('the status line entries of a room window', () => {
  it('list the unread count and highlight the server gave while the window is hidden', () => {
    const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hello')] }));
    const hidden = appReducer(desk, openRoom(ACCOUNT.key, '!other:wired.example', 'here'));

    const state = appReducer(
      hidden,
      roomSynced(roomSync({ counts: { notification: 3, highlight: 1 } })),
    );

    expect(statusEntries(state.layout, state.windows).windows).toStrictEqual([
      { number: 2, title: ROOM_ID, unread: 3, highlight: true },
    ]);
  });
});
