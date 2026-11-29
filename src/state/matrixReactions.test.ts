/** Tests the counting of `m.reaction` events: per target and key, duplicates ignored, redactions removed. */
import { describe, expect, it } from 'vitest';

import { ownReactionId, reactionsByEvent } from './matrixReactions';
import { appendSync } from './matrixTimeline';
import { message } from './matrixTimelineFixtures';
import { EMPTY_TIMELINE, type MatrixTimeline, type TimelineEvent } from './matrixTimelineTypes';

const ME = '@lain:wired.example';
const ALICE = '@alice:wired.example';

/** An `m.reaction` event `id` from `sender` with the key `key` on `$a`. */
function reaction(
  id: string,
  sender: string,
  on: { readonly key?: string; readonly target?: string } = {},
): TimelineEvent {
  const { key = '👍', target = '$a' } = on;
  return {
    event_id: id,
    type: 'm.reaction',
    sender,
    origin_server_ts: 2,
    content: { 'm.relates_to': { rel_type: 'm.annotation', event_id: target, key } },
  };
}

/** A redaction `id` of the event `target`. */
function redaction(id: string, target: string): TimelineEvent {
  return {
    event_id: id,
    type: 'm.room.redaction',
    sender: ME,
    origin_server_ts: 3,
    content: { redacts: target },
  };
}

/** The timeline holding `events` as one sync batch. */
function timelineOf(...events: readonly TimelineEvent[]): MatrixTimeline {
  return appendSync(EMPTY_TIMELINE, { events, limited: false, prevBatch: null });
}

describe(reactionsByEvent, () => {
  it('counts reactions per target event and key, with who sent them and the own event id', () => {
    const timeline = timelineOf(
      message('$a'),
      reaction('$r1', ALICE),
      reaction('$r2', ME),
      reaction('$r3', ALICE, { key: '🔥' }),
      reaction('$r4', ALICE, { target: '$b' }),
    );

    const found = reactionsByEvent(timeline, ME);

    expect(found.get('$a')).toStrictEqual([
      { key: '👍', count: 2, userIds: [ALICE, ME], ownEventId: '$r2' },
      { key: '🔥', count: 1, userIds: [ALICE], ownEventId: null },
    ]);
    expect(found.get('$b')).toStrictEqual([
      { key: '👍', count: 1, userIds: [ALICE], ownEventId: null },
    ]);
    expect(found.get('$r1')).toBeUndefined();
  });

  it('ignores a second reaction of the same key from the same user', () => {
    const timeline = timelineOf(message('$a'), reaction('$r1', ALICE), reaction('$r2', ALICE));

    expect(reactionsByEvent(timeline, ME).get('$a')).toStrictEqual([
      { key: '👍', count: 1, userIds: [ALICE], ownEventId: null },
    ]);
  });

  it('stops counting a reaction that was redacted', () => {
    const timeline = timelineOf(
      message('$a'),
      reaction('$r1', ALICE),
      reaction('$r2', ME),
      redaction('$x', '$r2'),
    );

    expect(reactionsByEvent(timeline, ME).get('$a')).toStrictEqual([
      { key: '👍', count: 1, userIds: [ALICE], ownEventId: null },
    ]);
  });

  it('leaves no entry for an event whose only reaction was redacted', () => {
    const timeline = timelineOf(message('$a'), reaction('$r1', ME), redaction('$x', '$r1'));

    expect(reactionsByEvent(timeline, ME).size).toBe(0);
  });

  it('skips reactions that are not well-formed annotations', () => {
    const wrongType: TimelineEvent = { ...message('$w'), content: {} };
    const noRelation: TimelineEvent = { ...reaction('$n', ALICE), content: {} };
    const wrongRel: TimelineEvent = {
      ...reaction('$t', ALICE),
      content: { 'm.relates_to': { rel_type: 'm.reference', event_id: '$a', key: '👍' } },
    };
    const noKey: TimelineEvent = {
      ...reaction('$k', ALICE),
      content: { 'm.relates_to': { rel_type: 'm.annotation', event_id: '$a', key: '' } },
    };
    const noTarget: TimelineEvent = {
      ...reaction('$e', ALICE),
      content: { 'm.relates_to': { rel_type: 'm.annotation', key: '👍' } },
    };

    const timeline = timelineOf(wrongType, noRelation, wrongRel, noKey, noTarget);

    expect(reactionsByEvent(timeline, ME).size).toBe(0);
  });
});

describe(ownReactionId, () => {
  const reactions = [{ key: '👍', count: 1, userIds: [ME], ownEventId: '$r2' }];

  it('finds the own reaction event of a key', () => {
    expect(ownReactionId(reactions, '👍')).toBe('$r2');
  });

  it('is null for a key nobody sent, and for an event without reactions', () => {
    expect(ownReactionId(reactions, '🔥')).toBeNull();
    expect(ownReactionId(undefined, '👍')).toBeNull();
  });
});
