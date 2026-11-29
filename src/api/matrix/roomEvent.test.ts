/**
 * Tests `getRoomEvent` against the spec's example (fixtures/matrix/room_event.json).
 */
import { describe, expect, it } from 'vitest';

import { getRoomEvent } from './roomEvent';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import roomEvent from '../fixtures/matrix/room_event.json';

describe(getRoomEvent, () => {
  it('fetches the event by room and event id', async () => {
    const calls = answerMatrix(roomEvent);

    const result = await getRoomEvent(MATRIX_SESSION, {
      roomId: '!636q39766251:matrix.org',
      eventId: '$asfDuShaf7Gafaw:matrix.org',
    });

    expect(calls).toStrictEqual([
      {
        method: 'GET',
        path: '/v3/rooms/!636q39766251%3Amatrix.org/event/%24asfDuShaf7Gafaw%3Amatrix.org',
        search: '',
        body: null,
      },
    ]);
    expect(result).toMatchObject({
      ok: true,
      value: { event_id: '$143273582443PhrSn:example.org', type: 'm.room.message' },
    });
  });
});
