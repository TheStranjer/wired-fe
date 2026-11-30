/**
 * Tests `logoutDevice`: the POST to `/v3/logout` with the bearer token, the
 * empty answer, and the failure the spec lists (a 401 `M_UNKNOWN_TOKEN`).
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { logoutDevice } from './logout';
import { server } from '../../test/server';

const BASE = 'https://matrix.example';
const ENDPOINT = `${BASE}/_matrix/client/v3/logout`;

describe(logoutDevice, () => {
  it('posts an empty object with the bearer token', async () => {
    let seen: { authorization: string | null; body: unknown } | null = null;
    server.use(
      http.post(ENDPOINT, async ({ request }) => {
        seen = { authorization: request.headers.get('Authorization'), body: await request.json() };
        return HttpResponse.json({});
      }),
    );

    await expect(logoutDevice({ baseUrl: BASE, token: 'tok' })).resolves.toStrictEqual({
      ok: true,
      value: undefined,
    });

    expect(seen).toStrictEqual({ authorization: 'Bearer tok', body: {} });
  });

  it('fails with the matrix error of an unknown token', async () => {
    server.use(
      http.post(ENDPOINT, () =>
        HttpResponse.json({ errcode: 'M_UNKNOWN_TOKEN', error: 'Gone' }, { status: 401 }),
      ),
    );

    await expect(logoutDevice({ baseUrl: BASE, token: 'tok' })).resolves.toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 401 },
    });
  });
});
