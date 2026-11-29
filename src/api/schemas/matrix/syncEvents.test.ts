/**
 * Tests the event schemas of `/sync`: each keeps the original object as `raw`,
 * and a malformed event is refused with a line that says where.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  type RawEvent,
  type SyncClientEvent,
  type SyncEvent,
  SyncClientEventSchema,
  SyncEventSchema,
  type SyncStrippedEvent,
  SyncStrippedEventSchema,
} from './syncEvents';

describe('the sync event schemas', () => {
  it('keeps the original object of a room event, with what the schema strips', () => {
    const raw: RawEvent = {
      type: 'm.room.message',
      event_id: '$a:example.org',
      sender: '@a:example.org',
      origin_server_ts: 1,
      content: { body: 'hi' },
      'org.example.extra': { nested: true },
    };
    const event: SyncClientEvent = v.parse(SyncClientEventSchema, raw);

    expect(event.event_id).toBe('$a:example.org');
    expect(event.raw).toStrictEqual(raw);
    expect('org.example.extra' in event).toBe(false);
  });

  it('keeps the original object of a basic event and of a stripped state event', () => {
    const basic: SyncEvent = v.parse(SyncEventSchema, { type: 'm.typing', content: {}, x: 1 });
    const stripped: SyncStrippedEvent = v.parse(SyncStrippedEventSchema, {
      type: 'm.room.name',
      sender: '@a:example.org',
      state_key: '',
      content: {},
      x: 2,
    });

    expect(basic.raw).toStrictEqual({ type: 'm.typing', content: {}, x: 1 });
    expect(stripped.raw['x']).toBe(2);
  });

  it('refuses an event that is not an object, with no place to name', () => {
    const result = v.safeParse(SyncEventSchema, 5);

    expect(result.success).toBe(false);
  });

  it('refuses an event missing a field, naming the field', () => {
    const result = v.safeParse(SyncEventSchema, { type: 'm.typing' });

    expect(result.issues?.[0]?.message).toBe(
      'content: Invalid key: Expected "content" but received undefined',
    );
  });
});
