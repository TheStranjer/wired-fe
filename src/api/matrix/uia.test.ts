/**
 * Tests `matrixRawUiaRequest`: a 401 user-interactive-auth response is the
 * typed `uiaRequired` outcome (spec example in fixtures/matrix/uia_required.json);
 * every other answer maps as for a plain raw call.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { matrixRawUiaRequest } from './uia';
import { abortReason } from '../../test/failingBody';
import { recordCalls } from '../../test/matrixCalls';
import uiaFixture from '../fixtures/matrix/uia_required.json';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'secret' };
const REQUEST = { method: 'POST', path: '/v3/thing', body: '{}' } as const;
const UIA_TEXT = JSON.stringify(uiaFixture);

describe(matrixRawUiaRequest, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns uiaRequired for the spec 401 example, keeping the body text', async () => {
    recordCalls(BASE, () => new Response(UIA_TEXT, { status: 401 }));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toStrictEqual({
      ok: true,
      value: {
        kind: 'uiaRequired',
        flows: [{ stages: ['example.type.foo'] }],
        session: 'xxxxxxyz',
        completed: [],
        params: { 'example.type.baz': { example_key: 'foobar' } },
        body: UIA_TEXT,
      },
    });
  });

  it('reads completed stages and tolerates a missing session and params', async () => {
    const text = '{"flows":[{"stages":["a","b"]}],"completed":["a"]}';
    recordCalls(BASE, () => new Response(text, { status: 401 }));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toStrictEqual({
      ok: true,
      value: {
        kind: 'uiaRequired',
        flows: [{ stages: ['a', 'b'] }],
        session: null,
        completed: ['a'],
        params: {},
        body: text,
      },
    });
  });

  it('returns done with the status and body of a 2xx', async () => {
    recordCalls(BASE, () => new Response('{"ok" : true}', { status: 200 }));

    await expect(matrixRawUiaRequest(SESSION, REQUEST)).resolves.toStrictEqual({
      ok: true,
      value: { kind: 'done', status: 200, body: '{"ok" : true}' },
    });
  });

  it('keeps a 401 Matrix error an error', async () => {
    recordCalls(
      BASE,
      () =>
        new Response('{"errcode":"M_UNKNOWN_TOKEN","error":"Bad","soft_logout":true}', {
          status: 401,
        }),
    );

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 401, error: { type: 'unknown-token', softLogout: true } },
    });
  });

  it('keeps a 401 that is not JSON an http error', async () => {
    recordCalls(BASE, () => new Response('<html>', { status: 401 }));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 401 } });
  });

  it('does not take a non-401 UIA-shaped body for a demand', async () => {
    recordCalls(BASE, () => new Response(UIA_TEXT, { status: 400 }));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 400 } });
  });

  it('fails with aborted when the 401 body cannot be read', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(abortReason());
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 401 }));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toStrictEqual({ ok: false, error: { kind: 'aborted' } });
  });

  it('fails with a network error when the request cannot be sent', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const result = await matrixRawUiaRequest(SESSION, REQUEST);

    expect(result).toStrictEqual({ ok: false, error: { kind: 'network', message: 'offline' } });
  });
});
