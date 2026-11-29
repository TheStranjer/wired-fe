/**
 * Tests `matrixRequest` over the shared MSW server: URL and header building,
 * the success path and its schema, and the transport failures. The Matrix
 * error mappings are in ./request.errors.test.ts.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type BoundMatrixSession, type MatrixSession, matrixRequest } from './request';
import { server } from '../../test/server';

const BASE = 'https://matrix.example';
const SESSION: MatrixSession = { baseUrl: BASE, token: 'secret' };
const schema = v.object({ n: v.number() });

describe(matrixRequest, () => {
  it('sends the bearer token and returns the validated body', async () => {
    const seen: (string | null)[] = [];
    server.use(
      http.get(`${BASE}/_matrix/client/v3/thing`, ({ request }) => {
        seen.push(
          request.headers.get('Authorization'),
          request.headers.get('Accept'),
          request.headers.get('Content-Type'),
        );
        return HttpResponse.json({ n: 1, extra: true });
      }),
    );

    const result = await matrixRequest(SESSION, { method: 'GET', path: '/v3/thing', schema });

    expect(result).toStrictEqual({ ok: true, value: { n: 1 } });
    expect(seen).toStrictEqual(['Bearer secret', 'application/json', null]);
  });

  it('sends no Authorization header without a token', async () => {
    let authorization: string | null = 'unset';
    server.use(
      http.get(`${BASE}/_matrix/client/v3/thing`, ({ request }) => {
        authorization = request.headers.get('Authorization');
        return HttpResponse.json({ n: 1 });
      }),
    );

    await matrixRequest(
      { baseUrl: BASE, token: null },
      { method: 'GET', path: '/v3/thing', schema },
    );

    expect(authorization).toBeNull();
  });

  it('sends the body as JSON with its content type', async () => {
    let received: unknown = null;
    let contentType: string | null = null;
    server.use(
      http.put(`${BASE}/_matrix/client/v3/thing/t1`, async ({ request }) => {
        received = await request.json();
        contentType = request.headers.get('Content-Type');
        return HttpResponse.json({ n: 2 });
      }),
    );

    const result = await matrixRequest(SESSION, {
      method: 'PUT',
      path: '/v3/thing/t1',
      body: { msgtype: 'm.text', body: 'hi' },
      schema,
    });

    expect(result).toStrictEqual({ ok: true, value: { n: 2 } });
    expect(received).toStrictEqual({ msgtype: 'm.text', body: 'hi' });
    expect(contentType).toBe('application/json');
  });

  it('builds the URL from a base URL with a trailing slash and the query', async () => {
    let url = '';
    server.use(
      http.get(`${BASE}/_matrix/client/v3/sync`, ({ request }) => {
        url = request.url;
        return HttpResponse.json({ n: 3 });
      }),
    );

    await matrixRequest(
      { baseUrl: `${BASE}/`, token: 'secret' },
      {
        method: 'GET',
        path: '/v3/sync',
        query: { since: 's1', timeout: 30_000, skip: undefined },
        schema,
      },
    );

    expect(url).toBe(`${BASE}/_matrix/client/v3/sync?since=s1&timeout=30000`);
  });

  it('fails with a parse error when the body does not fit the schema', async () => {
    server.use(http.get(`${BASE}/_matrix/client/v3/thing`, () => HttpResponse.json({ n: 'x' })));

    const result = await matrixRequest(SESSION, { method: 'GET', path: '/v3/thing', schema });

    expect(result).toMatchObject({ ok: false, error: { kind: 'parse' } });
  });

  it('fails with a network error when the request cannot be made', async () => {
    server.use(http.get(`${BASE}/_matrix/client/v3/thing`, () => HttpResponse.error()));

    const result = await matrixRequest(SESSION, { method: 'GET', path: '/v3/thing', schema });

    expect(result).toMatchObject({ ok: false, error: { kind: 'network' } });
  });

  it('fails with aborted when the signal aborts', async () => {
    const controller = new AbortController();
    controller.abort();

    const result = await matrixRequest(SESSION, {
      method: 'GET',
      path: '/v3/thing',
      signal: controller.signal,
      schema,
    });

    expect(result).toStrictEqual({ ok: false, error: { kind: 'aborted' } });
  });
});

describe('matrixRequest through a bound session', () => {
  it('lets the session send the call, with the call as it was asked', async () => {
    server.use(http.get(`${BASE}/_matrix/client/v3/thing`, () => HttpResponse.json({ n: 7 })));
    const paths: string[] = [];
    const bound: BoundMatrixSession = {
      baseUrl: BASE,
      request: async (call) => {
        paths.push(call.path);
        return await matrixRequest(SESSION, call);
      },
    };

    const result = await matrixRequest(bound, { method: 'GET', path: '/v3/thing', schema });

    expect(result).toStrictEqual({ ok: true, value: { n: 7 } });
    expect(paths).toStrictEqual(['/v3/thing']);
  });
});
