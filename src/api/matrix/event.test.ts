/**
 * Tests the shared Matrix event schemas against spec-example fixtures
 * (fixtures/matrix/): what parses, what is kept, and what is refused.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  type ClientEvent,
  ClientEventSchema,
  ClientEventWithoutRoomIdSchema,
  StrippedStateEventSchema,
  type StrippedStateEvent,
  type UnsignedData,
  UnsignedDataSchema,
} from './event';
import clientEvent from '../fixtures/matrix/client_event.json';
import stateEvent from '../fixtures/matrix/client_event_state.json';
import inviteState from '../fixtures/matrix/invite_room_state.json';

/** A copy of {@link object} without {@link key}. */
function without(object: object, key: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
}

describe('the client event schema', () => {
  it('parses a message event with its unsigned data and the redaction', () => {
    const event: ClientEvent = v.parse(ClientEventSchema, clientEvent);

    expect(event).toMatchObject({
      event_id: '$143273582443PhrSn:example.org',
      room_id: '!jEsUZKDJdhlrceRyVU:example.org',
      type: 'm.room.message',
      content: { body: 'This is an example text message', msgtype: 'm.text' },
      unsigned: {
        age: 1234,
        membership: 'join',
        transaction_id: 'wired-0001',
        redacted_because: { type: 'm.room.redaction', unsigned: { age: 1257 } },
      },
    });
    expect(event.state_key).toBeUndefined();
  });

  it('parses a state event with its state key, sticky data and previous state', () => {
    const event = v.parse(ClientEventSchema, stateEvent);

    expect(event.state_key).toBe('@alice:example.org');
    expect(event.sticky).toStrictEqual({ duration_ms: 600_000 });
    expect(event.unsigned?.prev_content).toStrictEqual({ membership: 'invite' });
    expect(event.unsigned?.replaces_state).toBe('$143273582443AbcDe:example.org');
  });

  it('refuses an event without a room id', () => {
    expect(v.safeParse(ClientEventSchema, without(clientEvent, 'room_id')).success).toBe(false);
  });

  it('refuses an event whose content is not an object', () => {
    expect(v.safeParse(ClientEventSchema, { ...clientEvent, content: 'hi' }).success).toBe(false);
  });
});

describe('the client event schema without a room id', () => {
  it('accepts the event without a room id, as /sync lists it', () => {
    const bare = without(clientEvent, 'room_id');

    expect(v.parse(ClientEventWithoutRoomIdSchema, bare).event_id).toBe(
      '$143273582443PhrSn:example.org',
    );
  });
});

describe('the unsigned data schema', () => {
  it('accepts an empty object', () => {
    const unsigned: UnsignedData = v.parse(UnsignedDataSchema, {});

    expect(unsigned).toStrictEqual({});
  });

  it('refuses a non-numeric age', () => {
    expect(v.safeParse(UnsignedDataSchema, { age: 'old' }).success).toBe(false);
  });
});

describe('the stripped state event schema', () => {
  it('parses the spec invite room state', () => {
    const events: StrippedStateEvent[] = v.parse(v.array(StrippedStateEventSchema), inviteState);

    expect(events).toStrictEqual(inviteState);
  });

  it('refuses a stripped event without a state key', () => {
    const bare = without(inviteState[0] ?? {}, 'state_key');

    expect(v.safeParse(StrippedStateEventSchema, bare).success).toBe(false);
  });
});
