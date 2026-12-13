/**
 * The trending posts endpoint over the shared MSW server: its query, how it
 * works out the next offset with and without a `Link` header, and one fixture
 * of the same two posts for each of Wired and Mastodon.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { trendingStatuses } from './trends';
import { server } from '../../test/server';
import mastodon from '../fixtures/trends/mastodon.json';
import wired from '../fixtures/trends/wired.json';
import type { Page } from '../page';
import type { Status } from '../schemas/status';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const TRENDS = `${ORIGIN}/api/v1/trends/statuses`;
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** Answer the list with {@link body}, recording each query. */
function serve(body: JsonBodyType, headers: Record<string, string> = {}): string[] {
  const queries: string[] = [];
  server.use(
    http.get(TRENDS, ({ request }) => {
      queries.push(new URL(request.url).search);

      return HttpResponse.json(body, { headers });
    }),
  );
  return queries;
}

/** The page of an answer that must have succeeded. */
async function pageOf(...args: Parameters<typeof trendingStatuses>): Promise<Page<Status>> {
  const result = await trendingStatuses(...args);

  if (!result.ok) {
    throw new Error('the trending list failed');
  }
  return result.value;
}

/** The post's author as `user@host`, from `fqn` or else `acct` seen from {@link ORIGIN}. */
function handleOf({ account }: Status): string {
  const local = account.acct.includes('@') ? '' : `@${new URL(ORIGIN).hostname}`;
  return account.fqn ?? `${account.acct}${local}`;
}

describe.each([
  ['Wired', wired],
  ['Mastodon', mastodon],
])('trending posts on %s', (_backend, fixture) => {
  it('maps to the same ids, content and authors, highest first', async () => {
    serve(fixture);

    const { items } = await pageOf(SESSION);

    expect(items.map((item) => [item.id, item.content, handleOf(item)])).toStrictEqual([
      ['AhZQp4rent1W1r3dSt4tus00', '<p>She is everywhere now.</p>', 'lain@wired.example'],
      ['AhZQq8u0t3W1r3dSt4tus01', '<p>The wired is all one network.</p>', 'alice@other.example'],
    ]);
  });
});

describe(trendingStatuses, () => {
  it('asks for the first page with the default limit and no offset', async () => {
    const queries = serve([]);

    await pageOf(SESSION);

    expect(queries).toStrictEqual(['?limit=20']);
  });

  it('sends the offset cursor and the limit of a later page', async () => {
    const queries = serve([]);

    await pageOf(SESSION, { cursor: { offset: '20' }, limit: 40 });

    expect(queries).toStrictEqual(['?offset=20&limit=40']);
  });

  it.each([
    ['the first page', undefined, '2'],
    ['a later page', { offset: '20' }, '22'],
    ['a page after a garbage offset', { offset: 'x' }, '2'],
  ])('counts on from %s when it came back full', async (_name, cursor, offset) => {
    serve(wired);

    const page = await pageOf(SESSION, { limit: 2, ...(cursor === undefined ? {} : { cursor }) });

    expect(page.links).toStrictEqual({ next: { offset }, prev: null });
  });

  it('ends the list at a short page without a Link header', async () => {
    serve(wired);

    const page = await pageOf(SESSION);

    expect(page.links).toStrictEqual({ next: null, prev: null });
  });

  it('prefers the next cursor of the Link header and drops its prev', async () => {
    const next = `<${TRENDS}?offset=60&limit=2>; rel="next"`;
    serve(wired, { Link: `${next}, <${TRENDS}?offset=0>; rel="prev"` });

    const page = await pageOf(SESSION, { limit: 2 });

    expect(page.links).toStrictEqual({ next: { offset: '60', limit: '2' }, prev: null });
  });

  it('passes a 404 through', async () => {
    server.use(http.get(TRENDS, () => HttpResponse.json({ error: 'nope' }, { status: 404 })));

    const result = await trendingStatuses(SESSION);

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 404 } });
  });

  it('passes a network error through', async () => {
    server.use(http.get(TRENDS, () => HttpResponse.error()));

    const result = await trendingStatuses(SESSION);

    expect(result).toMatchObject({ ok: false, error: { kind: 'network' } });
  });
});
