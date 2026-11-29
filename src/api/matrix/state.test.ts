/**
 * Tests `getRoomState` and `setRoomState` against the spec's examples
 * (fixtures/matrix/room_state.json and event_id.json).
 */
import { describe, expect, it } from 'vitest';

import { getRoomState, setRoomState } from './state';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import eventId from '../fixtures/matrix/event_id.json';
import roomState from '../fixtures/matrix/room_state.json';

describe(getRoomState, () => {
  it('returns the state events', async () => {
    const calls = answerMatrix(roomState);

    const result = await getRoomState(MATRIX_SESSION, '!636q39766251:example.com');

    expect(calls).toStrictEqual([
      {
        method: 'GET',
        path: '/v3/rooms/!636q39766251%3Aexample.com/state',
        search: '',
        body: null,
      },
    ]);
    expect(result).toMatchObject({
      ok: true,
      value: [{ type: 'm.room.name' }, { type: 'm.room.member' }],
    });
  });
});

describe(setRoomState, () => {
  it('puts the content under the type and state key', async () => {
    const calls = answerMatrix(eventId);

    const result = await setRoomState(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      type: 'm.room.member',
      stateKey: '@alice:example.org',
      content: { membership: 'join' },
    });

    expect(calls).toStrictEqual([
      {
        method: 'PUT',
        path: '/v3/rooms/!636q39766251%3Aexample.com/state/m.room.member/%40alice%3Aexample.org',
        search: '',
        body: { membership: 'join' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '$YUwRidLecu:example.com' });
  });

  it('keeps the trailing slash of an empty state key', async () => {
    const calls = answerMatrix(eventId);

    await setRoomState(MATRIX_SESSION, {
      roomId: '!r:example.com',
      type: 'm.room.name',
      stateKey: '',
      content: { name: 'The room name' },
    });

    expect(calls[0]?.path).toBe('/v3/rooms/!r%3Aexample.com/state/m.room.name/');
  });
});
