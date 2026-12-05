/**
 * The scheduled post endpoints and the two answers of a create, over each
 * backend's recorded fixture: a create with a time answers `scheduled`, one
 * without `posted`; the list follows its `Link` pages; reschedule and cancel
 * hit the post's own path.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { cancelScheduled, listScheduled, rescheduleStatus } from './scheduledStatuses';
import { createStatus } from './statusWrite';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import mastodon from '../fixtures/scheduled/mastodon.json';
import pleroma from '../fixtures/scheduled/pleroma.json';
import wired from '../fixtures/scheduled/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };
const AT = '2026-12-05T18:00:00.000Z';
const BACKENDS = [
  ['mastodon', mastodon],
  ['pleroma', pleroma],
  ['wired', wired],
] as const;

describe('creating a post', () => {
  it.each(BACKENDS)('answers scheduled for %s when a time is sent', async (_name, fixture) => {
    const bodies: unknown[] = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(fixture.scheduled);
      }),
    );

    const answer = await createStatus(SESSION, { status: 'hi', scheduledAt: AT }, 'key');

    expect(bodies).toStrictEqual([{ status: 'hi', scheduled_at: AT }]);
    expect(answer).toMatchObject({
      ok: true,
      value: {
        kind: 'scheduled',
        scheduled: {
          id: fixture.scheduled.id,
          params: { text: 'Close the world.', spoiler_text: '' },
          media_attachments: [],
        },
      },
    });
  });

  it('answers posted for a status', async () => {
    server.use(http.post(`${ORIGIN}/api/v1/statuses`, () => HttpResponse.json(status('9'))));

    const answer = await createStatus(SESSION, { status: 'hi' }, 'key');

    expect(answer).toMatchObject({ ok: true, value: { kind: 'posted', status: { id: '9' } } });
  });
});

/** The first page links to the second, which the `max_id` asks for. */
function servePages(): void {
  const link = `<${ORIGIN}/api/v1/scheduled_statuses?max_id=3221>; rel="next"`;
  server.use(
    http.get(`${ORIGIN}/api/v1/scheduled_statuses`, ({ request }) => {
      const older = new URL(request.url).searchParams.get('max_id') === '3221';
      return older
        ? HttpResponse.json(wired.list)
        : HttpResponse.json(mastodon.list, { headers: { Link: link } });
    }),
  );
}

describe(listScheduled, () => {
  it.each(BACKENDS)('reads the %s list', async (_name, fixture) => {
    server.use(
      http.get(`${ORIGIN}/api/v1/scheduled_statuses`, () => HttpResponse.json(fixture.list)),
    );

    const answer = await listScheduled(SESSION);

    expect(answer).toMatchObject({ ok: true, value: fixture.list.map(({ id }) => ({ id })) });
  });

  it('follows the next page of the Link header', async () => {
    servePages();

    const answer = await listScheduled(SESSION);

    expect(answer).toMatchObject({
      ok: true,
      value: [{ id: '3222' }, { id: '3221' }, { id: 'w1' }],
    });
  });

  it('passes a failure on', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/scheduled_statuses`, () => HttpResponse.json({}, { status: 500 })),
    );

    const answer = await listScheduled(SESSION);

    expect(answer.ok).toBe(false);
  });
});

describe('changing a scheduled post', () => {
  it('PUTs the new time and reads the moved post', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.put(`${ORIGIN}/api/v1/scheduled_statuses/w1`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(wired.scheduled);
      }),
    );

    const answer = await rescheduleStatus(SESSION, 'w1', AT);

    expect(bodies).toStrictEqual([{ scheduled_at: AT }]);
    expect(answer).toMatchObject({ ok: true, value: { id: 'w1' } });
  });

  it('DELETEs a cancelled post', async () => {
    server.use(http.delete(`${ORIGIN}/api/v1/scheduled_statuses/7`, () => HttpResponse.json({})));

    const answer = await cancelScheduled(SESSION, '7');

    expect(answer.ok).toBe(true);
  });
});
