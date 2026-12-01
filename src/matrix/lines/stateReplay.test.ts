/** Tests for what state events replaced when the server sent no `prev_content`. */
import { describe, expect, it } from 'vitest';

import { ME, stateEvent } from './lineFixtures';
import { priorContents } from './stateReplay';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** A state event `id` of `type` for `ME`, with the content. */
function event(id: string, type: string, content: Record<string, unknown>): TimelineEvent {
  return { ...stateEvent(type, content, { stateKey: ME }), event_id: id };
}

/** {@link base} as a server sends it with `unsigned.prev_content`. */
function withPrev(base: TimelineEvent, prev: Record<string, unknown>): TimelineEvent {
  return { ...base, unsigned: { prev_content: prev } };
}

describe(priorContents, () => {
  it('has nothing for the first event of its type and key', () => {
    expect(priorContents([event('$1', 'm.room.member', { membership: 'join' })]).size).toBe(0);
  });

  it('takes the content of the earlier event of the same type and key', () => {
    const prior = priorContents([
      event('$1', 'm.room.member', { membership: 'join', displayname: 'A' }),
      event('$2', 'm.room.power_levels', { ban: 50 }),
      event('$3', 'm.room.member', { membership: 'join', displayname: 'B' }),
    ]);

    expect(prior.get('$3')).toStrictEqual({ membership: 'join', displayname: 'A' });
    expect(prior.has('$2')).toBe(false);
  });

  it('prefers what the server sent, and goes on from the event it came with', () => {
    const prior = priorContents([
      withPrev(event('$1', 'm.room.member', { displayname: 'B' }), { displayname: 'A' }),
      event('$2', 'm.room.member', { displayname: 'C' }),
    ]);

    expect(prior.get('$1')).toStrictEqual({ displayname: 'A' });
    expect(prior.get('$2')).toStrictEqual({ displayname: 'B' });
  });

  it('ignores events that are not state', () => {
    const message: TimelineEvent = {
      event_id: '$m',
      type: 'm.room.message',
      sender: ME,
      origin_server_ts: 1,
      content: {},
    };

    expect(priorContents([message, message]).size).toBe(0);
  });
});
