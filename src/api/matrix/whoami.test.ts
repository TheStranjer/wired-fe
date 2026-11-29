/**
 * Tests `getWhoami` against the spec's example response
 * (fixtures/matrix/whoami.json) and the failures the spec lists for it.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type Whoami, getWhoami } from './whoami';
import { server } from '../../test/server';
import whoamiFixture from '../fixtures/matrix/whoami.json';

const BASE = 'https://matrix.example';
const ENDPOINT = `${BASE}/_matrix/client/v3/account/whoami`;

describe(getWhoami, () => {
  it('maps the spec example onto userId and deviceId', async () => {
    server.use(http.get(ENDPOINT, () => HttpResponse.json(whoamiFixture)));

    const expected: Whoami = { userId: '@joe:example.org', deviceId: 'ABC1234' };

    await expect(getWhoami({ baseUrl: BASE, token: 'tok' })).resolves.toStrictEqual({
      ok: true,
      value: expected,
    });
  });

  it('sends the bearer token', async () => {
    let authorization: string | null = null;
    server.use(
      http.get(ENDPOINT, ({ request }) => {
        authorization = request.headers.get('Authorization');
        return HttpResponse.json(whoamiFixture);
      }),
    );

    await getWhoami({ baseUrl: BASE, token: 'tok' });

    expect(authorization).toBe('Bearer tok');
  });

  it('reports no device for a token without one', async () => {
    server.use(http.get(ENDPOINT, () => HttpResponse.json({ user_id: '@bot:example.org' })));

    await expect(getWhoami({ baseUrl: BASE, token: 'tok' })).resolves.toStrictEqual({
      ok: true,
      value: { userId: '@bot:example.org', deviceId: null },
    });
  });

  it('fails with the matrix error of the spec 401 example', async () => {
    server.use(
      http.get(ENDPOINT, () =>
        HttpResponse.json(
          { errcode: 'M_UNKNOWN_TOKEN', error: 'Unrecognised access token.' },
          { status: 401 },
        ),
      ),
    );

    const result = await getWhoami({ baseUrl: BASE, token: 'tok' }, new AbortController().signal);

    expect(result).toStrictEqual({
      ok: false,
      error: {
        kind: 'matrix',
        status: 401,
        error: {
          type: 'unknown-token',
          errcode: 'M_UNKNOWN_TOKEN',
          message: 'Unrecognised access token.',
          softLogout: false,
        },
      },
    });
  });
});
