/**
 * Tests for the Connected impressions endpoint over the shared MSW server:
 * the body is snake_case and exact, `accepted` is read, an empty list sends
 * nothing and a refusal is an `http` error.
 */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { type Impression, postImpressions } from './connectedImpressions';
import { ok } from '../../lib/result';
import { server } from '../../test/server';

const SESSION = { origin: 'https://wired.example', token: 'secret' };

const URL = `${SESSION.origin}/api/v1/wired/timelines/connected/impressions`;

const ITEM: Impression = {
  statusId: '01a',
  dwellMs: 5400.4,
  openedThread: true,
  openedMedia: false,
  openedProfile: false,
  openedLink: false,
};

/** Answer every report with {@link body}; returns the bodies sent. */
function serveImpressions(body: object, status = 200): unknown[] {
  const sent: unknown[] = [];
  server.use(
    http.post(URL, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(body, { status });
    }),
  );
  return sent;
}

describe(postImpressions, () => {
  it('sends the items in snake_case and answers how many matched', async () => {
    const sent = serveImpressions({ accepted: 1 });
    const other = { ...ITEM, statusId: '01b', dwellMs: 0, openedThread: false, openedLink: true };

    await expect(postImpressions(SESSION, [ITEM, other])).resolves.toStrictEqual(ok(1));

    expect(sent).toStrictEqual([
      {
        impressions: [
          {
            status_id: '01a',
            dwell_ms: 5400,
            opened_thread: true,
            opened_media: false,
            opened_profile: false,
            opened_link: false,
          },
          {
            status_id: '01b',
            dwell_ms: 0,
            opened_thread: false,
            opened_media: false,
            opened_profile: false,
            opened_link: true,
          },
        ],
      },
    ]);
  });

  it('sends nothing for an empty list', async () => {
    const sent = serveImpressions({ accepted: 9 });

    await expect(postImpressions(SESSION, [])).resolves.toStrictEqual(ok(0));

    expect(sent).toStrictEqual([]);
  });

  it('passes a 403 through', async () => {
    serveImpressions({ error: 'impressions are only collected for learning readers' }, 403);

    await expect(postImpressions(SESSION, [ITEM])).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 403 },
    });
  });
});
