/**
 * Tests the raw-body call: the body goes out unchanged, the answer comes back
 * as text, and failures map as for `matrixRequest`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { matrixRawRequest } from './raw';
import { abortReason } from '../../test/failingBody';
import { recordCalls } from '../../test/matrixCalls';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'secret' };
const ODD_BODY = '{ "a" :  1,\n "b":"\\u00e9" }';
const ODD_ANSWER = '{"one_time_key_counts" : {"x":1}}';

describe(matrixRawRequest, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the body byte for byte and returns the answer text untouched', async () => {
    const seen = recordCalls(BASE, () => new Response(ODD_ANSWER, { status: 200 }));

    const result = await matrixRawRequest(SESSION, {
      method: 'POST',
      path: '/v3/thing',
      body: ODD_BODY,
    });

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: ODD_ANSWER } });
    expect(seen).toStrictEqual([
      {
        method: 'POST',
        path: '/_matrix/client/v3/thing',
        search: '',
        body: ODD_BODY,
        contentType: 'application/json',
        authorization: 'Bearer secret',
      },
    ]);
  });

  it('sends no body and no content type when it has none, and keeps the query', async () => {
    const seen = recordCalls(BASE, () => new Response('', { status: 200 }));

    await matrixRawRequest(SESSION, { method: 'GET', path: '/v3/thing', query: { a: 'b c' } });

    expect(seen[0]).toMatchObject({ method: 'GET', search: '?a=b+c', body: '', contentType: null });
  });

  it('fails with the matrix error of a Matrix error response', async () => {
    recordCalls(
      BASE,
      () => new Response('{"errcode":"M_FORBIDDEN","error":"No"}', { status: 403 }),
    );

    const result = await matrixRawRequest(SESSION, { method: 'GET', path: '/v3/thing' });

    expect(result).toStrictEqual({
      ok: false,
      error: {
        kind: 'matrix',
        status: 403,
        error: { type: 'forbidden', errcode: 'M_FORBIDDEN', message: 'No' },
      },
    });
  });

  it('falls back to an http error for an error body that is not a Matrix error', async () => {
    recordCalls(BASE, () => new Response('oops', { status: 502 }));

    const result = await matrixRawRequest(SESSION, { method: 'GET', path: '/v3/thing' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 502 } });
  });

  it('fails with a network error when the request cannot be sent', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const result = await matrixRawRequest(SESSION, { method: 'GET', path: '/v3/thing' });

    expect(result).toStrictEqual({ ok: false, error: { kind: 'network', message: 'offline' } });
  });

  it('fails with aborted when the answer body read is aborted', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(abortReason());
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 200 }));

    const result = await matrixRawRequest(SESSION, { method: 'GET', path: '/v3/thing' });

    expect(result).toStrictEqual({ ok: false, error: { kind: 'aborted' } });
  });
});
