/**
 * Tests for the labels of a room's messages (WFE-387): the n-th message,
 * oldest first, answers to the n-th label in any case; edits and non-message
 * events are not labelled; any other label names nothing.
 */
import { describe, expect, it } from 'vitest';

import { eventForLabel } from './matrixLabels';
import type { MatrixRoom } from './matrixSyncRoom';
import { roomOf } from './roomWindow';
import {
  ROOM_WINDOW,
  memberEvent,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
} from '../test/roomWindow';

/** The edit `$edit` of `$1`. */
const EDIT = {
  ...textEvent('$edit', '* one'),
  content: {
    msgtype: 'm.text',
    body: '* one',
    'm.new_content': { msgtype: 'm.text', body: 'one!' },
    'm.relates_to': { rel_type: 'm.replace', event_id: '$1' },
  },
};

/** A room whose timeline is a message, a state event, an edit and two more messages. */
function room(): MatrixRoom {
  const state = roomDesk(
    roomSync({
      state: [memberEvent('@lain:wired.example', 'lain')],
      timeline: [
        textEvent('$1', 'one'),
        stateEvent('$topic', 'm.room.topic', { topic: 'x' }),
        EDIT,
        textEvent('$2', 'two'),
        {
          ...textEvent('$3', 'three'),
          content: { msgtype: 'm.text', body: 'three', 'm.relates_to': 'x' },
        },
      ],
    }),
  );
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  const found = win === undefined ? null : roomOf(state, win);
  if (found === null) {
    throw new Error('the room window has no room');
  }
  return found;
}

describe(eventForLabel, () => {
  it('names the messages in order, skipping what is not one', () => {
    const found = room();

    expect(eventForLabel(found, 'a0')).toBe('$1');
    expect(eventForLabel(found, 'a1')).toBe('$2');
    expect(eventForLabel(found, 'a2')).toBe('$3');
  });

  it('answers to a label in any case', () => {
    expect(eventForLabel(room(), 'A1')).toBe('$2');
  });

  it('names nothing for a label past the last message', () => {
    expect(eventForLabel(room(), 'a3')).toBeNull();
  });
});
