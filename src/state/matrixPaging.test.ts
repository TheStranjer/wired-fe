/**
 * Tests for a page of room history (WFE-370): older pages and gap pages go
 * into the timeline, the members the page names into the roster, and a page
 * asked from a token the timeline no longer holds changes nothing.
 */
import { describe, expect, it } from 'vitest';

import { applyPage, pagingToken, type MatrixPagedAction } from './matrixPaging';
import { type MatrixRoom, emptyRoom } from './matrixSyncRoom';
import { appendSync } from './matrixTimeline';
import { messages } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE } from './matrixTimelineTypes';
import { appReducer } from './reducer';
import type { ClientEvent } from '../api/matrix/event';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, textEvent } from '../test/roomWindow';

/** `ids` as the pages of `/messages` list them. */
function chunk(...ids: readonly string[]): ClientEvent[] {
  return messages(...ids).map((event) => ({ ...event, room_id: '!r:x' }));
}

/** A room with `$c` and `$d` paged back from `p1`, and a gap before `$g` paged from `p5`. */
function gappedRoom(): MatrixRoom {
  const first = appendSync(EMPTY_TIMELINE, {
    limited: true,
    prevBatch: 'p1',
    events: messages('$c', '$d'),
  });
  const timeline = appendSync(first, { limited: true, prevBatch: 'p5', events: messages('$g') });
  return { ...emptyRoom('!r:x'), timeline };
}

/** A page action of {@link mode} asked from {@link from}. */
function paged(mode: 'older' | 'gap', from: string, ids: readonly string[]): MatrixPagedAction {
  return {
    type: 'matrixPaged',
    accountKey: 'k',
    roomId: '!r:x',
    mode,
    from,
    page: { chunk: chunk(...ids), state: [], end: 'p2' },
  };
}

describe(pagingToken, () => {
  it('is the back token for older and the gap token for a gap', () => {
    expect(pagingToken(gappedRoom(), 'older')).toBe('p1');
    expect(pagingToken(gappedRoom(), 'gap')).toBe('p5');
  });
});

describe(applyPage, () => {
  it('puts an older page before the oldest event', () => {
    const next = applyPage(gappedRoom(), paged('older', 'p1', ['$b', '$a']));

    expect(next.timeline.events).toStrictEqual(['$a', '$b', '$c', '$d', '$g']);
    expect(next.timeline.backToken).toBe('p2');
  });

  it('puts a gap page before the first event after the gap', () => {
    const next = applyPage(gappedRoom(), paged('gap', 'p5', ['$f', '$e']));

    expect(next.timeline.events).toStrictEqual(['$c', '$d', '$e', '$f', '$g']);
    expect(next.timeline.gapBefore).toBe('p2');
  });

  it('feeds the members of the page to the roster', () => {
    const action = paged('older', 'p1', ['$b']);
    const next = applyPage(gappedRoom(), {
      ...action,
      page: {
        ...action.page,
        state: [
          {
            event_id: '$m',
            type: 'm.room.member',
            sender: '@lain:wired.example',
            origin_server_ts: 1,
            room_id: '!r:x',
            state_key: '@lain:wired.example',
            content: { membership: 'join', displayname: 'Lain' },
          },
        ],
      },
    });

    expect(next.members.byUserId.get('@lain:wired.example')).toMatchObject({
      displayName: 'Lain',
    });
  });

  it('ignores a page asked from a token the timeline does not hold', () => {
    const room = gappedRoom();

    expect(applyPage(room, paged('older', 'stale', ['$b']))).toBe(room);
    expect(applyPage(room, paged('gap', 'p1', ['$f']))).toBe(room);
  });
});

describe('the matrixPaged action', () => {
  const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'one')], prevBatch: 'p1' }));
  const action: MatrixPagedAction = {
    type: 'matrixPaged',
    accountKey: ACCOUNT.key,
    roomId: ROOM_ID,
    mode: 'older',
    from: 'p1',
    page: { chunk: [], state: [], end: null },
  };

  it('moves the timeline of the room it names', () => {
    const next = appReducer(desk, action);

    expect(next.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID)?.timeline.backToken).toBeNull();
  });

  it('leaves the state alone for a room or an account it does not know', () => {
    expect(appReducer(desk, { ...action, roomId: '!other:wired.example' })).toBe(desk);
    expect(appReducer(desk, { ...action, accountKey: 'other' })).toBe(desk);
  });
});
