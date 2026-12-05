/**
 * Tests for the marker endpoints (decision 22) over the shared MSW server,
 * with the recorded Wired, Mastodon and Pleroma fixtures: GET repeats
 * `timeline[]`, POST sends only the given timelines, a 409 is retried once and
 * every other failure is the plain ApiError.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { getMarkers, saveMarkers } from './markers';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';
import mastodonFixture from '../fixtures/markers/mastodon.json';
import pleromaFixture from '../fixtures/markers/pleroma.json';
import wiredFixture from '../fixtures/markers/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';

const URL_PATH = `${ORIGIN}/api/v1/markers`;

const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

const CONFLICT = { status: 409, body: { error: 'Conflict during update, please try again' } };

/** One canned answer. */
type Answer = { readonly status: number; readonly body: JsonBodyType };

/** Answers each request with the next of {@link answers}, repeating the last; returns the requests seen. */
function serve(...answers: readonly Answer[]): Request[] {
  const seen: Request[] = [];
  server.use(
    http.all(URL_PATH, ({ request }) => {
      const answer = answers[Math.min(seen.length, answers.length - 1)];
      seen.push(request.clone());
      return HttpResponse.json(answer?.body, { status: answer?.status ?? 500 });
    }),
  );
  return seen;
}

describe(getMarkers, () => {
  it.each([
    ['Wired', wiredFixture],
    ['Mastodon', mastodonFixture],
    ['Pleroma', pleromaFixture],
  ])('reads the %s answer', async (_backend, fixture) => {
    serve({ status: 200, body: fixture });

    await expect(getMarkers(SESSION, ['home', 'notifications'])).resolves.toStrictEqual(
      ok(fixture),
    );
  });

  it('asks for each timeline with its own timeline[] parameter', async () => {
    const seen = serve({ status: 200, body: {} });

    await getMarkers(SESSION, ['home', 'notifications']);

    const url = new URL(seen[0]?.url ?? '');

    expect([...url.searchParams]).toStrictEqual([
      ['timeline[]', 'home'],
      ['timeline[]', 'notifications'],
    ]);
    expect(seen[0]?.method).toBe('GET');
    expect(seen[0]?.headers.get('Authorization')).toBe('Bearer secret');
  });

  it('returns a failure as the ApiError', async () => {
    serve({ status: 404, body: { error: 'Not Found' } });

    await expect(getMarkers(SESSION, ['home'])).resolves.toStrictEqual(
      err({ kind: 'http', status: 404, message: 'Not Found' }),
    );
  });
});

describe(saveMarkers, () => {
  it.each([
    [{ home: '9' }, { home: { last_read_id: '9' } }],
    [{ notifications: '4' }, { notifications: { last_read_id: '4' } }],
    [
      { home: '9', notifications: '4' },
      { home: { last_read_id: '9' }, notifications: { last_read_id: '4' } },
    ],
  ])('posts only the given keys of %o', async (positions, body) => {
    const seen = serve({ status: 200, body: wiredFixture });

    await expect(saveMarkers(SESSION, positions)).resolves.toStrictEqual(ok(wiredFixture));
    expect(seen.map((request) => request.method)).toStrictEqual(['POST']);
    expect(seen[0]?.headers.get('Content-Type')).toBe('application/json');
    await expect(seen[0]?.json()).resolves.toStrictEqual(body);
  });

  it('retries a 409 once with the same body', async () => {
    const seen = serve(CONFLICT, { status: 200, body: mastodonFixture });

    await expect(saveMarkers(SESSION, { home: '9' })).resolves.toStrictEqual(ok(mastodonFixture));
    expect(seen).toHaveLength(2);
    await expect(seen[1]?.json()).resolves.toStrictEqual({ home: { last_read_id: '9' } });
  });

  it('reports a second 409', async () => {
    const seen = serve(CONFLICT);

    await expect(saveMarkers(SESSION, { home: '9' })).resolves.toStrictEqual(
      err({ kind: 'http', status: 409, message: CONFLICT.body.error }),
    );
    expect(seen).toHaveLength(2);
  });

  it('asks for the request to outlive the page only when told to', async () => {
    serve({ status: 200, body: {} });
    const fetched = vi.spyOn(globalThis, 'fetch');

    await saveMarkers(SESSION, { home: '9' }, true);
    await saveMarkers(SESSION, { home: '9' });

    expect(fetched.mock.calls[0]?.[1]).toMatchObject({ keepalive: true });
    expect(fetched.mock.calls[1]?.[1]).not.toHaveProperty('keepalive');
  });

  it('does not retry another failure', async () => {
    const seen = serve({ status: 500, body: { error: 'Boom' } });

    await expect(saveMarkers(SESSION, { home: '9' })).resolves.toStrictEqual(
      err({ kind: 'http', status: 500, message: 'Boom' }),
    );
    expect(seen).toHaveLength(1);
  });

  it('reports a dropped connection as a network error', async () => {
    server.use(http.post(URL_PATH, () => HttpResponse.error()));

    await expect(saveMarkers(SESSION, { home: '9' })).resolves.toMatchObject({
      ok: false,
      error: { kind: 'network' },
    });
  });
});
