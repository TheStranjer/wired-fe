/**
 * Tests how `matrixRequest` turns a failed response into an `ApiError`: each
 * kind of Matrix error, a body that is not JSON, and a body that cannot be read.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type MatrixSession, matrixRequest } from './request';
import { abortReason } from '../../test/failingBody';
import { server } from '../../test/server';

const BASE = 'https://matrix.example';
const SESSION: MatrixSession = { baseUrl: BASE, token: 'secret' };
const schema = v.object({ n: v.number() });

/** Serve {@link response} for the one endpoint and call it. */
async function call(response: () => Response): ReturnType<typeof matrixRequest<{ n: number }>> {
  server.use(http.get(`${BASE}/_matrix/client/v3/thing`, response));
  return await matrixRequest(SESSION, { method: 'GET', path: '/v3/thing', schema });
}

describe(matrixRequest, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fails with the wait of M_LIMIT_EXCEEDED', async () => {
    const result = await call(() =>
      HttpResponse.json(
        { errcode: 'M_LIMIT_EXCEEDED', error: 'Too many requests', retry_after_ms: 2000 },
        { status: 429 },
      ),
    );

    expect(result).toStrictEqual({
      ok: false,
      error: {
        kind: 'matrix',
        status: 429,
        error: {
          type: 'limit-exceeded',
          errcode: 'M_LIMIT_EXCEEDED',
          message: 'Too many requests',
          retryAfterMs: 2000,
        },
      },
    });
  });

  it('fails with the soft_logout of M_UNKNOWN_TOKEN', async () => {
    const result = await call(() =>
      HttpResponse.json(
        { errcode: 'M_UNKNOWN_TOKEN', error: 'Soft logged out', soft_logout: true },
        { status: 401 },
      ),
    );

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 401, error: { type: 'unknown-token', softLogout: true } },
    });
  });

  it.each([
    ['M_FORBIDDEN', 403, 'forbidden'],
    ['M_NOT_FOUND', 404, 'not-found'],
    ['M_UNKNOWN', 500, 'unknown'],
  ])('fails with %s', async (errcode, status, type) => {
    const result = await call(() => HttpResponse.json({ errcode, error: 'No' }, { status }));

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', status, error: { type, errcode, message: 'No' } },
    });
  });

  it('keeps the errcode of any other error', async () => {
    const result = await call(() =>
      HttpResponse.json({ errcode: 'M_ROOM_IN_USE', error: 'Alias taken' }, { status: 400 }),
    );

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'matrix', error: { type: 'other', errcode: 'M_ROOM_IN_USE' } },
    });
  });

  it('falls back to an http error for an error body that is not JSON', async () => {
    const result = await call(
      () => new Response('<html>Bad Gateway</html>', { status: 502, statusText: 'Bad Gateway' }),
    );

    expect(result).toStrictEqual({
      ok: false,
      error: { kind: 'http', status: 502, message: 'Bad Gateway' },
    });
  });

  it('falls back to rate-limited for a 429 that is not a Matrix error', async () => {
    const result = await call(
      () => new Response('slow down', { status: 429, headers: { 'Retry-After': '3' } }),
    );

    expect(result).toMatchObject({ ok: false, error: { kind: 'rate-limited' } });
  });

  it('fails with aborted when the error body read is aborted', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(abortReason());
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 500 }));

    const result = await matrixRequest(SESSION, { method: 'GET', path: '/v3/thing', schema });

    expect(result).toStrictEqual({ ok: false, error: { kind: 'aborted' } });
  });
});
