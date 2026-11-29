/**
 * Tests for what a room window's log holds (WFE-367): messages as lines in
 * timeline order, an edit applied to the line it replaces and not a line of
 * its own, state events as muted lines, and the events that are neither left
 * out.
 */
import { describe, expect, it } from 'vitest';

import { isStateLine, roomItems } from './roomItems';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { roomOf } from '../../state/roomWindow';
import {
  ME,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
  wireEvent,
} from '../../test/roomWindow';

/** The room of the desk that {@link sync} delivers. */
function roomAfter(...timeline: readonly Record<string, unknown>[]): MatrixRoom {
  const state = roomDesk(roomSync({ timeline }));
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  const room = win === undefined ? null : roomOf(state, win);
  if (room === null) {
    throw new Error('no room');
  }
  return room;
}

/** The edit of message {@link target} to {@link body}. */
function edit(target: string, body: string): Record<string, unknown> {
  return wireEvent('$edit', 'm.room.message', {
    msgtype: 'm.text',
    body: `* ${body}`,
    'm.new_content': { msgtype: 'm.text', body },
    'm.relates_to': { rel_type: 'm.replace', event_id: target },
  });
}

describe(roomItems, () => {
  it('lists messages as lines, oldest first, with the sender as own or not', () => {
    const items = roomItems(
      roomAfter(textEvent('$1', 'hello'), textEvent('$2', 'present day', '@bob:wired.example')),
      ME,
    );

    expect(items).toMatchObject([
      { eventId: '$1', text: 'hello', isOwn: true },
      { eventId: '$2', text: 'present day', isOwn: false },
    ]);
  });

  it('applies an edit to the line it replaces and gives it no line of its own', () => {
    const items = roomItems(roomAfter(textEvent('$1', 'helo'), edit('$1', 'hello')), ME);

    expect(items).toMatchObject([{ eventId: '$1', text: 'hello', edited: true }]);
  });

  it('lists a state event with words as a muted line between the messages', () => {
    const topic = stateEvent('$t', 'm.room.topic', { topic: 'serial experiments' });
    const items = roomItems(roomAfter(textEvent('$1', 'a'), topic, textEvent('$2', 'b')), ME);

    expect(items.map((item) => item.eventId)).toStrictEqual(['$1', '$t', '$2']);
    expect(items.map(isStateLine)).toStrictEqual([false, true, false]);
  });

  it('leaves out an event that is neither a message nor a state line', () => {
    const items = roomItems(
      roomAfter(wireEvent('$r', 'm.reaction', {}), stateEvent('$x', 'org.example.unknown', {})),
      ME,
    );

    expect(items).toStrictEqual([]);
  });
});

/** The `m.reaction` event `id` of {@link sender} putting 👍 on `$1`. */
function reactionEvent(id: string, sender: string): Record<string, unknown> {
  const relation = { rel_type: 'm.annotation', event_id: '$1', key: '👍' };
  return { ...wireEvent(id, 'm.reaction', { 'm.relates_to': relation }), sender };
}

describe('reactions in roomItems', () => {
  it('dresses the message with its counted reactions and makes no line of their own', () => {
    const items = roomItems(
      roomAfter(
        textEvent('$1', 'hello'),
        reactionEvent('$r1', ME),
        reactionEvent('$r2', '@bob:wired.example'),
        reactionEvent('$r3', '@bob:wired.example'),
      ),
      ME,
    );

    expect(items).toMatchObject([
      { eventId: '$1', reactions: [{ key: '👍', count: 2, ownEventId: '$r1' }] },
    ]);
  });

  it('drops a reaction that a later redaction removed', () => {
    const redaction = wireEvent('$x', 'm.room.redaction', { redacts: '$r1' });
    const items = roomItems(
      roomAfter(textEvent('$1', 'hello'), reactionEvent('$r1', ME), redaction),
      ME,
    );

    expect(items).toHaveLength(1);
    expect(items[0]).not.toHaveProperty('reactions');
  });
});
