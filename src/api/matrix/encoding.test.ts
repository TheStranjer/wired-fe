/**
 * Path encoding of the room endpoints: a room id (`!abc:example.org`), an alias
 * (`#room:example.org`) and an event id (`$event`) reach the homeserver as
 * percent-encoded path segments, never as a fragment or a raw `$`.
 */
import { describe, expect, it } from 'vitest';

import { getEventContext } from './context';
import { resolveAlias } from './directory';
import { joinRoom } from './join';
import { getRoomEvent } from './roomEvent';
import { redactEvent } from './send';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';

describe('path encoding', () => {
  it('encodes a room id', async () => {
    const calls = answerMatrix({});

    await joinRoom(MATRIX_SESSION, { roomIdOrAlias: '!abc:example.org' });

    expect(calls[0]?.path).toBe('/v3/join/!abc%3Aexample.org');
  });

  it('encodes an alias', async () => {
    const calls = answerMatrix({});

    await resolveAlias(MATRIX_SESSION, '#room:example.org');
    await joinRoom(MATRIX_SESSION, { roomIdOrAlias: '#room:example.org' });

    expect(calls.map((call) => call.path)).toStrictEqual([
      '/v3/directory/room/%23room%3Aexample.org',
      '/v3/join/%23room%3Aexample.org',
    ]);
  });

  it('encodes an event id', async () => {
    const calls = answerMatrix({});
    const room = '!abc:example.org';

    await getRoomEvent(MATRIX_SESSION, { roomId: room, eventId: '$event' });
    await getEventContext(MATRIX_SESSION, { roomId: room, eventId: '$event' });
    await redactEvent(MATRIX_SESSION, { roomId: room, eventId: '$event', txnId: 't' });

    expect(calls.map((call) => call.path)).toStrictEqual([
      '/v3/rooms/!abc%3Aexample.org/event/%24event',
      '/v3/rooms/!abc%3Aexample.org/context/%24event',
      '/v3/rooms/!abc%3Aexample.org/redact/%24event/t',
    ]);
  });
});
