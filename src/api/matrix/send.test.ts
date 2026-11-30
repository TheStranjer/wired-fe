/**
 * Tests `sendEvent` and `redactEvent` against the spec's example answers
 * (fixtures/matrix/event_id.json and redaction.json).
 */
import { describe, expect, it } from 'vitest';

import { redactEvent, sendEvent, sendEventRaw, sendEventText } from './send';
import { MATRIX_SESSION, answerMatrix, recordCalls } from '../../test/matrixCalls';
import eventId from '../fixtures/matrix/event_id.json';
import redaction from '../fixtures/matrix/redaction.json';

const BASE = 'https://matrix.example';

describe(sendEvent, () => {
  it('puts the content under the type and transaction id', async () => {
    const calls = answerMatrix(eventId);

    const result = await sendEvent(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      type: 'm.room.message',
      txnId: 'txn-1',
      content: { msgtype: 'm.text', body: 'hello' },
      stickyDurationMs: 60000,
    });

    expect(calls).toStrictEqual([
      {
        method: 'PUT',
        path: '/v3/rooms/!636q39766251%3Aexample.com/send/m.room.message/txn-1',
        search: '?sticky_duration_ms=60000',
        body: { msgtype: 'm.text', body: 'hello' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '$YUwRidLecu:example.com' });
  });

  it('sends no query without a sticky duration', async () => {
    const calls = answerMatrix(eventId);

    await sendEvent(MATRIX_SESSION, {
      roomId: '!r:example.com',
      type: 'm.room.message',
      txnId: 't',
      content: {},
    });

    expect(calls[0]?.search).toBe('');
  });

  it('fails with the matrix error of a forbidden send', async () => {
    answerMatrix(
      { errcode: 'M_FORBIDDEN', error: 'You do not have permission to send the event.' },
      403,
    );

    const result = await sendEvent(MATRIX_SESSION, {
      roomId: '!r:example.com',
      type: 'm.room.message',
      txnId: 't',
      content: {},
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'matrix', status: 403 } });
  });
});

describe(sendEventRaw, () => {
  it('puts the body text unchanged and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response('{ "event_id" : "$e" }', { status: 200 }));
    const body = '{ "algorithm":"m.megolm.v1.aes-sha2",  "ciphertext" : "x" }';

    const result = await sendEventRaw(
      { baseUrl: BASE, token: 'tok' },
      { roomId: '!r:example.com', type: 'm.room.encrypted', txnId: 'txn/1', body },
    );

    expect(result).toStrictEqual({
      ok: true,
      value: { status: 200, body: '{ "event_id" : "$e" }' },
    });
    expect(seen).toMatchObject([
      {
        method: 'PUT',
        path: '/_matrix/client/v3/rooms/!r%3Aexample.com/send/m.room.encrypted/txn%2F1',
        body,
      },
    ]);
  });
});

describe(sendEventText, () => {
  it('puts the body text unchanged and returns the event id', async () => {
    const seen = recordCalls(BASE, () => Response.json({ event_id: '$e' }));
    const body = '{ "algorithm":"m.megolm.v1.aes-sha2",  "ciphertext" : "x" }';

    const result = await sendEventText(MATRIX_SESSION, {
      roomId: '!r:example.com',
      type: 'm.room.encrypted',
      txnId: 'txn-1',
      body,
    });

    expect(result).toStrictEqual({ ok: true, value: '$e' });
    expect(seen).toMatchObject([
      {
        method: 'PUT',
        path: '/_matrix/client/v3/rooms/!r%3Aexample.com/send/m.room.encrypted/txn-1',
        body,
      },
    ]);
  });
});

describe(redactEvent, () => {
  it('puts the reason under the event and transaction id', async () => {
    const calls = answerMatrix(redaction);

    const result = await redactEvent(MATRIX_SESSION, {
      roomId: '!636q39766251:example.com',
      eventId: '$143273582443PhrSn:example.org',
      txnId: 'txn-2',
      reason: 'spam',
    });

    expect(calls).toStrictEqual([
      {
        method: 'PUT',
        path: '/v3/rooms/!636q39766251%3Aexample.com/redact/%24143273582443PhrSn%3Aexample.org/txn-2',
        search: '',
        body: { reason: 'spam' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '$YUwQidLecu:example.com' });
  });
});
