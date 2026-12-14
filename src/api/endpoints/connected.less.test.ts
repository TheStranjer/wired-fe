/**
 * Tests for "show less like this" on the Connected timeline over the shared
 * MSW server: the post's id goes up as JSON, and an unknown post is an error.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { showLess } from './connected';
import { ok } from '../../lib/result';
import { server } from '../../test/server';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const URL_OF_SHOW_LESS = `${ORIGIN}/api/v1/wired/timelines/connected/show_less`;
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

describe(showLess, () => {
  it('posts the status id and answers nothing', async () => {
    const bodies: string[] = [];
    server.use(
      http.post(URL_OF_SHOW_LESS, async ({ request }) => {
        bodies.push(await request.text());

        return HttpResponse.json({});
      }),
    );

    const result = await showLess(SESSION, '7');

    expect(bodies).toStrictEqual(['{"status_id":"7"}']);
    expect(result).toStrictEqual(ok(null));
  });

  it('answers an unknown post with an http error', async () => {
    server.use(
      http.post(URL_OF_SHOW_LESS, () =>
        HttpResponse.json({ error: 'Record not found' }, { status: 404 }),
      ),
    );

    const result = await showLess(SESSION, '7');

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 404 } });
  });
});
