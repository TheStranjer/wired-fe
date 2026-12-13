/**
 * Tests for the Connected timeline endpoint over the shared MSW server: the
 * first page sends only its limit, a later one sends the `next` link's cursor,
 * there is never a `prev`, and only a 410 says the ranking snapshot expired.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { connectedTimeline, isSnapshotExpired } from './connected';
import { err } from '../../lib/result';
import { server } from '../../test/server';
import type { ApiError } from '../errors';
import fixture from '../fixtures/connected/wired.json';
import type { Page } from '../page';
import type { Status } from '../schemas/status';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const URL_OF_LIST = `${ORIGIN}/api/v1/wired/timelines/connected`;
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** The cursor the fixture's `next` link carries. */
const NEXT = { page: '0190c1a2-7b3e-7cc1-9a51-3f7d2b1e9a00', offset: '20', limit: '20' };

/** Answer the list with the fixture's page, recording each query. */
function serve(headers: Record<string, string>): Record<string, string>[] {
  const queries: Record<string, string>[] = [];
  server.use(
    http.get(URL_OF_LIST, ({ request }) => {
      queries.push(Object.fromEntries(new URL(request.url).searchParams));

      return HttpResponse.json(fixture.page, { headers });
    }),
  );
  return queries;
}

/** The page of an answer that must have succeeded. */
async function pageOf(...args: Parameters<typeof connectedTimeline>): Promise<Page<Status>> {
  const result = await connectedTimeline(...args);

  if (!result.ok) {
    throw new Error('the Connected timeline failed');
  }
  return result.value;
}

/** The error of an answer that must have failed. */
async function errorOf(response: Response): Promise<ApiError> {
  server.use(http.get(URL_OF_LIST, () => response));
  const result = await connectedTimeline(SESSION);

  if (result.ok) {
    throw new Error('the Connected timeline succeeded');
  }
  return result.error;
}

describe(connectedTimeline, () => {
  it('sends only the limit for the first page', async () => {
    const queries = serve({ Link: fixture.link });

    const page = await pageOf(SESSION, { limit: 20 });

    expect(queries).toStrictEqual([{ limit: '20' }]);
    expect(page.items.map((item) => item.id)).toStrictEqual(fixture.page.map((item) => item.id));
    expect(page.links).toStrictEqual({ next: NEXT, prev: null });
  });

  it("sends the next link's cursor for a later page", async () => {
    const queries = serve({ Link: fixture.link });
    const first = await pageOf(SESSION);

    await pageOf(SESSION, { cursor: first.links.next ?? {} });

    expect(queries).toStrictEqual([{}, NEXT]);
  });

  it('has no next page without a Link header', async () => {
    serve({});

    const page = await pageOf(SESSION);

    expect(page.links).toStrictEqual({ next: null, prev: null });
  });

  it('answers an aborted signal with the aborted error', async () => {
    serve({});
    const controller = new AbortController();
    controller.abort();

    const result = await connectedTimeline(SESSION, undefined, controller.signal);

    expect(result).toStrictEqual(err({ kind: 'aborted' }));
  });
});

describe(isSnapshotExpired, () => {
  it('recognizes the 410 of an expired snapshot', async () => {
    const error = await errorOf(HttpResponse.json({ error: 'snapshot expired' }, { status: 410 }));

    expect(error).toMatchObject({ kind: 'http', status: 410 });
    expect(isSnapshotExpired(error)).toBe(true);
  });

  it('is false for another http error', async () => {
    const error = await errorOf(HttpResponse.json({ error: 'not found' }, { status: 404 }));

    expect(isSnapshotExpired(error)).toBe(false);
  });

  it('is false for a network error', async () => {
    const error = await errorOf(HttpResponse.error());

    expect(error.kind).toBe('network');
    expect(isSnapshotExpired(error)).toBe(false);
  });
});
