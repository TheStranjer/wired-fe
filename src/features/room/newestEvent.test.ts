/** Tests for the event a room window marks read (WFE-377): the newest the server has, never a local echo. */
import { describe, expect, it } from 'vitest';

import { newestSentEventId } from './newestEvent';
import { addLocalEcho, failLocalEcho } from '../../state/matrixTimelineEcho';
import { message } from '../../state/matrixTimelineFixtures';
import { roomDesk, roomSync, syncedRoom, textEvent } from '../../test/roomWindow';

describe(newestSentEventId, () => {
  it('is the newest event of the timeline', () => {
    const sync = roomSync({ timeline: [textEvent('$1', 'a'), textEvent('$2', 'b')] });

    expect(newestSentEventId(syncedRoom(roomDesk(sync)))).toBe('$2');
  });

  it('is none for a room with no events', () => {
    expect(newestSentEventId(syncedRoom(roomDesk(roomSync({}))))).toBeNull();
  });

  it('skips the local echoes after it, pending and failed alike', () => {
    const room = syncedRoom(roomDesk(roomSync({ timeline: [textEvent('$1', 'a')] })));
    const pending = addLocalEcho(room.timeline, 't1', message('$x'));
    const failed = failLocalEcho(addLocalEcho(pending, 't2', message('$y')), 't2', 'nope');

    expect(newestSentEventId({ ...room, timeline: failed })).toBe('$1');
  });
});
