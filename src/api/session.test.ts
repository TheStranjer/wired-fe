/**
 * Tests for session forwarding: the session's origin selects the instance and
 * its token becomes the `Authorization` header — a null token sends none.
 * Everything past origin and token is `apiRequest`'s business (./http.test.ts).
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { type ApiSession, sessionRequest, sessionRequestData, sessionRequestPage } from './session';
import { err, ok } from '../lib/result';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

const PATH = '/api/v1/accounts/verify_credentials';

const profileSchema = v.object({ id: v.string(), name: v.string() });

const PROFILE = { id: '1', name: 'Lain' };

describe(sessionRequest, () => {
  it('sends the session token as a bearer header', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer secret');

        return HttpResponse.json(PROFILE);
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequest(session, { path: PATH, schema: profileSchema });

    expect(result).toStrictEqual(ok({ data: PROFILE, link: null }));
  });

  it('sends no Authorization header when the token is null', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, ({ request }) => {
        expect(request.headers.has('Authorization')).toBe(false);

        return HttpResponse.json(PROFILE);
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: null };
    const result = await sessionRequest(session, { path: PATH, schema: profileSchema });

    expect(result).toStrictEqual(ok({ data: PROFILE, link: null }));
  });

  it('sends no fetch cache mode unless the caller asks for one', async () => {
    server.use(http.get(`${ORIGIN}${PATH}`, () => HttpResponse.json(PROFILE)));
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const session: ApiSession = { origin: ORIGIN, token: 'secret' };

    await sessionRequest(session, { path: PATH, schema: profileSchema });
    await sessionRequest(session, { path: PATH, cache: 'no-store', schema: profileSchema });

    expect(fetchSpy.mock.calls.map(([, init]) => init?.cache)).toStrictEqual([
      undefined,
      'no-store',
    ]);
  });

  it('forwards the remaining request options unchanged', async () => {
    server.use(
      http.post(`${ORIGIN}/statuses`, async ({ request }) => {
        const url = new URL(request.url);

        expect(request.headers.get('Content-Type')).toBe('application/json');
        expect(url.searchParams.get('source')).toBe('web');

        const payload: unknown = await request.json();

        expect(payload).toStrictEqual({ status: 'hello' });

        return HttpResponse.json(PROFILE, { headers: { Link: '<https://x/n>; rel="next"' } });
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequest(session, {
      path: '/statuses',
      method: 'POST',
      query: { source: 'web' },
      json: { status: 'hello' },
      schema: profileSchema,
    });

    expect(result).toStrictEqual(ok({ data: PROFILE, link: '<https://x/n>; rel="next"' }));
  });
});

describe(sessionRequestData, () => {
  it('keeps only the validated data of a success', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, () => {
        return HttpResponse.json({ ...PROFILE, secret: 'x' });
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequestData(session, { path: PATH, schema: profileSchema });

    expect(result).toStrictEqual(ok(PROFILE));
  });

  it('passes a failure through unchanged', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, () => {
        return HttpResponse.json({ error: 'Denied' }, { status: 403 });
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequestData(session, { path: PATH, schema: profileSchema });

    expect(result).toStrictEqual(err({ kind: 'http', status: 403, message: 'Denied' }));
  });
});

describe(sessionRequestPage, () => {
  it('wraps the items and the parsed Link header into a page', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer secret');

        return HttpResponse.json([PROFILE], {
          headers: { Link: `<${ORIGIN}${PATH}?max_id=9>; rel="next"` },
        });
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequestPage(session, {
      path: PATH,
      schema: v.array(profileSchema),
    });

    expect(result).toStrictEqual(
      ok({ items: [PROFILE], links: { next: { max_id: '9' }, prev: null } }),
    );
  });

  it('passes a failure through unchanged', async () => {
    server.use(
      http.get(`${ORIGIN}${PATH}`, () => {
        return HttpResponse.json({ error: 'Denied' }, { status: 403 });
      }),
    );

    const session: ApiSession = { origin: ORIGIN, token: 'secret' };
    const result = await sessionRequestPage(session, {
      path: PATH,
      schema: v.array(profileSchema),
    });

    expect(result).toStrictEqual(err({ kind: 'http', status: 403, message: 'Denied' }));
  });
});
