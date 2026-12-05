/**
 * Tests for the bookmark list endpoint, on one post of each backend: it asks
 * `GET /api/v1/bookmarks`, and its cursors are the ones the `Link` header
 * names — bookmark ids, never a status id — sent back as they came.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { bookmarks } from './timelines';
import { server } from '../../test/server';
import mastodonFixture from '../fixtures/status/mastodon.json';
import pleromaFixture from '../fixtures/status/pleroma.json';
import wiredFixture from '../fixtures/status/wired.json';
import type { Page } from '../page';
import type { Status } from '../schemas/status';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const URL_OF_LIST = `${ORIGIN}/api/v1/bookmarks`;
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** A `Link` header whose cursors are bookmark ids, unlike any status id. */
const LINK = `<${URL_OF_LIST}?max_id=501>; rel="next", <${URL_OF_LIST}?min_id=777>; rel="prev"`;

/** Answer the list with {@link body} under {@link LINK}, recording each query. */
function serve(body: JsonBodyType): string[] {
  const queries: string[] = [];
  server.use(
    http.get(URL_OF_LIST, ({ request }) => {
      queries.push(new URL(request.url).search);

      return HttpResponse.json(body, { headers: { Link: LINK } });
    }),
  );
  return queries;
}

/** The page of an answer that must have succeeded. */
async function pageOf(...args: Parameters<typeof bookmarks>): Promise<Page<Status>> {
  const result = await bookmarks(...args);

  if (!result.ok) {
    throw new Error('the bookmark list failed');
  }
  return result.value;
}

describe(bookmarks, () => {
  it.each([
    ['wired', wiredFixture],
    ['mastodon', mastodonFixture],
    ['pleroma', pleromaFixture],
  ])('reads a %s page with the cursors of its Link header', async (_backend, fixture) => {
    const queries = serve([fixture]);

    const page = await pageOf(SESSION);

    expect(page.items.map((item) => item.id)).toStrictEqual([fixture.id]);
    expect(page.links).toStrictEqual({ next: { max_id: '501' }, prev: { min_id: '777' } });
    expect(queries).toStrictEqual(['']);
  });

  it('pages older with the header cursor, not the last status id', async () => {
    const queries = serve([wiredFixture]);
    const first = await pageOf(SESSION, { limit: 40 });
    const cursor = first.links.next ?? {};

    await pageOf(SESSION, { cursor, limit: 40 });

    expect(queries).toStrictEqual(['?limit=40', '?max_id=501&limit=40']);
  });

  it('answers an aborted signal with the aborted error', async () => {
    const controller = new AbortController();
    controller.abort();

    const result = await bookmarks(SESSION, undefined, controller.signal);

    expect(result).toMatchObject({ ok: false, error: { kind: 'aborted' } });
  });
});
