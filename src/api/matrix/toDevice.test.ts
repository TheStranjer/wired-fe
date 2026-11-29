/**
 * Tests `sendToDevice`: the body goes out unchanged to the event-type and
 * transaction path, percent-encoded, and the raw answer comes back.
 */
import { describe, expect, it } from 'vitest';

import { sendToDevice } from './toDevice';
import { recordCalls } from '../../test/matrixCalls';

const BASE = 'https://matrix.example';

describe(sendToDevice, () => {
  it('puts the body to /v3/sendToDevice/{eventType}/{txnId} and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response('{ }', { status: 200 }));
    const body = '{ "messages":{"@a:b":{"*":{"k" : 1}}} }';

    const result = await sendToDevice(
      { baseUrl: BASE, token: 'tok' },
      { eventType: 'm.room.encrypted', txnId: 'txn/1', body },
    );

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: '{ }' } });
    expect(seen).toMatchObject([
      {
        method: 'PUT',
        path: '/_matrix/client/v3/sendToDevice/m.room.encrypted/txn%2F1',
        body,
      },
    ]);
  });
});
