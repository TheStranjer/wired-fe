/**
 * Tests for the connected window's page fetch where the window itself cannot
 * reach: an expired cursor that carries no limit, and a failure that is not an
 * expired snapshot. Also its catch-up while no pane draws it.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { fetchConnectedPage } from './windowKind';
import { LAIN } from '../../test/bookmarkDesk';
import { server } from '../../test/server';

const URL_OF_FEED = `${LAIN.origin}/api/v1/wired/timelines/connected`;
const SESSION = { origin: LAIN.origin, token: LAIN.token };
const CURSOR = { page: 'snap-1', offset: '40' };

/** Answer a request behind a cursor with `status` and any other with an empty page. */
function serveFailing(status: number): string[] {
  const asked: string[] = [];
  server.use(
    http.get(URL_OF_FEED, ({ request }) => {
      const url = new URL(request.url);
      asked.push(url.search);
      return url.searchParams.has('page')
        ? HttpResponse.json({ error: 'gone' }, { status })
        : HttpResponse.json([]);
    }),
  );
  return asked;
}

describe('the connected page fetch', () => {
  it('starts again with no query when the expired page asked for no limit', async () => {
    const asked = serveFailing(410);

    const answer = await fetchConnectedPage(
      SESSION,
      { cursor: CURSOR },
      new AbortController().signal,
    );

    expect(answer.ok).toBe(true);
    expect(asked).toStrictEqual([expect.stringContaining('page=snap-1'), '']);
  });

  it('answers any other failure as it is, without asking again', async () => {
    const asked = serveFailing(500);

    const answer = await fetchConnectedPage(
      SESSION,
      { cursor: CURSOR, limit: 40 },
      new AbortController().signal,
    );

    expect(answer.ok).toBe(false);
    expect(asked).toHaveLength(1);
  });
});
