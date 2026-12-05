/**
 * The unread count endpoint over the MSW server, with the answers Wired and
 * Mastodon give, and its failure passed through.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { unreadCount } from './notifications';
import { server } from '../../test/server';
import mastodonFixture from '../fixtures/unreadCount/mastodon.json';
import wiredFixture from '../fixtures/unreadCount/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };
const PATH = `${ORIGIN}/api/v2/notifications/unread_count`;

describe(unreadCount, () => {
  it.each([
    ['Wired', wiredFixture, 3],
    ['Mastodon', mastodonFixture, 100],
  ])('reads the count %s answers', async (_backend, fixture, count) => {
    server.use(
      http.get(PATH, ({ request }) => {
        expect(request.headers.get('Authorization')).toBe('Bearer secret');

        return HttpResponse.json(fixture);
      }),
    );

    await expect(unreadCount(SESSION)).resolves.toStrictEqual({ ok: true, value: count });
  });

  it('passes a failure through', async () => {
    server.use(http.get(PATH, () => HttpResponse.json({ error: 'no' }, { status: 404 })));

    await expect(unreadCount(SESSION)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 404 },
    });
  });
});
