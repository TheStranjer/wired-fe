/**
 * Tests for the `matrixDecrypted` action (WFE-389): events the decryptor
 * worked on after they reached a room's timeline replace the held events of
 * the same ids, keeping their place; an unknown account or room changes
 * nothing.
 */
import { describe, expect, it } from 'vitest';

import type { MatrixDecryptedAction } from './matrixDecrypted';
import type { TimelineEvent } from './matrixTimelineTypes';
import { appReducer } from './reducer';
import {
  ACCOUNT,
  ROOM_ID,
  roomDesk,
  roomSync,
  syncedRoom,
  textEvent,
  wireEvent,
} from '../test/roomWindow';

/** A desk whose room holds the encrypted events `$1` and `$2` and the message `$3`. */
function desk() {
  const encrypted = (id: string) =>
    wireEvent(id, 'm.room.encrypted', { algorithm: 'm.megolm.v1.aes-sha2', session_id: 'S1' });
  return roomDesk(
    roomSync({ timeline: [encrypted('$1'), encrypted('$2'), textEvent('$3', 'plain')] }),
  );
}

/** The event {@link id} opened to {@link body}. */
function opened(id: string, body: string): TimelineEvent {
  return {
    event_id: id,
    type: 'm.room.message',
    sender: '@lain:wired.example',
    origin_server_ts: 1,
    content: { msgtype: 'm.text', body },
    trust: { shield: 'grey', reason: 'authenticity_not_guaranteed' },
  };
}

/** The action that brings {@link events} to the room of {@link accountKey}. */
function action(
  events: readonly TimelineEvent[],
  accountKey = ACCOUNT.key,
  roomId = ROOM_ID,
): MatrixDecryptedAction {
  return { type: 'matrixDecrypted', accountKey, roomId, events };
}

describe('the matrixDecrypted action', () => {
  it('swaps each event for the one of its id, keeping the order', () => {
    const next = appReducer(desk(), action([opened('$2', 'two'), opened('$1', 'one')]));
    const { timeline } = syncedRoom(next);

    expect(timeline.events).toStrictEqual(['$1', '$2', '$3']);
    expect(timeline.byId.get('$1')?.event).toMatchObject({
      type: 'm.room.message',
      trust: { shield: 'grey' },
    });
    expect(timeline.byId.get('$2')?.event.content['body']).toBe('two');
    expect(timeline.byId.get('$3')?.event.content['body']).toBe('plain');
  });

  it('marks an event that still cannot be read with the reason', () => {
    const shut: TimelineEvent = {
      ...opened('$1', ''),
      type: 'm.room.encrypted',
      utd: 'before_join',
    };

    const next = appReducer(desk(), action([shut]));

    expect(syncedRoom(next).timeline.byId.get('$1')?.event).toMatchObject({ utd: 'before_join' });
  });

  it('changes nothing for an event the timeline does not hold', () => {
    const state = desk();
    const next = appReducer(state, action([opened('$9', 'lost')]));

    expect(syncedRoom(next).timeline.events).toStrictEqual(['$1', '$2', '$3']);
  });

  it('changes nothing for a room or an account it does not know', () => {
    const state = desk();

    expect(appReducer(state, action([opened('$1', 'x')], ACCOUNT.key, '!other:x'))).toBe(state);
    expect(appReducer(state, action([opened('$1', 'x')], 'nobody'))).toBe(state);
  });
});
