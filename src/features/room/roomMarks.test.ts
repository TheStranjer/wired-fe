/**
 * Tests for the edges of a room's timeline (WFE-370): the gap, the beginning
 * of the room, and the oldest event's id.
 */
import { describe, expect, it } from 'vitest';

import { roomMarks } from './roomMarks';
import { emptyRoom } from '../../state/matrixSyncRoom';
import { appendSync } from '../../state/matrixTimeline';
import { messages } from '../../state/matrixTimelineFixtures';
import { EMPTY_TIMELINE } from '../../state/matrixTimelineTypes';

describe(roomMarks, () => {
  it('has no marks for a room that is not synced', () => {
    expect(roomMarks(null)).toStrictEqual({ gap: false, beginning: false, oldest: '' });
  });

  it('has none for a synced room without events', () => {
    expect(roomMarks(emptyRoom('!r:x'))).toStrictEqual({
      gap: false,
      beginning: false,
      oldest: '',
    });
  });

  it('marks the beginning when events are held and nothing is older', () => {
    const timeline = appendSync(EMPTY_TIMELINE, {
      limited: false,
      prevBatch: undefined,
      events: messages('$a'),
    });

    expect(roomMarks({ ...emptyRoom('!r:x'), timeline })).toStrictEqual({
      gap: false,
      beginning: true,
      oldest: '$a',
    });
  });

  it('marks a gap and no beginning while older events can be paged', () => {
    const first = appendSync(EMPTY_TIMELINE, {
      limited: true,
      prevBatch: 'p1',
      events: messages('$a'),
    });
    const timeline = appendSync(first, { limited: true, prevBatch: 'p2', events: messages('$b') });

    expect(roomMarks({ ...emptyRoom('!r:x'), timeline })).toStrictEqual({
      gap: true,
      beginning: false,
      oldest: '$a',
    });
  });
});
