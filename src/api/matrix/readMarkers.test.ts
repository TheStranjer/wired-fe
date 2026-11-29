/** Tests the read markers call: the fully-read marker with a public or a private receipt. */
import { describe, expect, it } from 'vitest';

import { sendReadMarkers } from './readMarkers';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import empty from '../fixtures/matrix/empty.json';

const ROOM = '!au1ba7o:matrix.org';

describe(sendReadMarkers, () => {
  it('posts the fully-read marker and a public receipt for the event', async () => {
    const calls = answerMatrix(empty);

    const result = await sendReadMarkers(MATRIX_SESSION, {
      roomId: ROOM,
      eventId: '$e1',
      privateReceipt: false,
    });

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: '/v3/rooms/!au1ba7o%3Amatrix.org/read_markers',
        search: '',
        body: { 'm.fully_read': '$e1', 'm.read': '$e1' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: undefined });
  });

  it('sends the private receipt instead when asked', async () => {
    const calls = answerMatrix(empty);

    await sendReadMarkers(MATRIX_SESSION, { roomId: ROOM, eventId: '$e2', privateReceipt: true });

    expect(calls[0]?.body).toStrictEqual({ 'm.fully_read': '$e2', 'm.read.private': '$e2' });
  });
});
