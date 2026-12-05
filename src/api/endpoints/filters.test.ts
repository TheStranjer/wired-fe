/** Tests for the v1 filter list endpoint. */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { listFilters } from './filters';
import { server } from '../../test/server';
import wired from '../fixtures/filter/wired.json';

const SESSION = { origin: 'https://wired.example', token: 't' };

describe(listFilters, () => {
  it('asks /api/v1/filters with the token and parses the list', async () => {
    let auth: string | null = null;
    server.use(
      http.get(`${SESSION.origin}/api/v1/filters`, ({ request }) => {
        auth = request.headers.get('authorization');
        return HttpResponse.json(wired);
      }),
    );

    await expect(listFilters(SESSION)).resolves.toStrictEqual({ ok: true, value: wired });
    expect(auth).toBe('Bearer t');
  });
});
