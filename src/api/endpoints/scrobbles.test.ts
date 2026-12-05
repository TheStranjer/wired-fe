/**
 * The scrobble endpoints over the shared MSW server (decision 23): a post
 * sends only its non-blank fields with the link as `externalLink`, a `local`
 * draft never leaves, a 422 comes back with the server's message; the list
 * sends its cursor and limit and reads its `Link` header.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { type ScrobbleDraft, type ScrobbleError, listScrobbles, postScrobble } from './scrobbles';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';
import pleromaFixture from '../fixtures/scrobbles/pleroma.json';
import wiredFixture from '../fixtures/scrobbles/wired.json';
import { ScrobbleSchema } from '../schemas/scrobble';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';

const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

const POST_URL = `${ORIGIN}/api/v1/pleroma/scrobble`;

const LIST_URL = `${ORIGIN}/api/v1/pleroma/accounts/:id/scrobbles`;

/** Posts {@link draft} and answers the body the server received. */
async function sentBody(draft: ScrobbleDraft): Promise<unknown> {
  let body: unknown = null;
  server.use(
    http.post(POST_URL, async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(wiredFixture[0]);
    }),
  );

  const result = await postScrobble(SESSION, draft);

  expect(result).toStrictEqual(ok(v.parse(ScrobbleSchema, wiredFixture[0])));

  return body;
}

describe(postScrobble, () => {
  it('sends every set field, the link spelled externalLink', async () => {
    const body = await sentBody({
      title: 'Duvet',
      artist: 'bôa',
      album: 'Twilight',
      lengthMs: 203000,
      externalLink: 'https://music.example/tracks/duvet',
      visibility: 'unlisted',
    });

    expect(body).toStrictEqual({
      title: 'Duvet',
      artist: 'bôa',
      album: 'Twilight',
      length: 203000,
      externalLink: 'https://music.example/tracks/duvet',
      visibility: 'unlisted',
    });
  });

  it('leaves out blank and unset optional fields', async () => {
    const body = await sentBody({ title: 'Duvet', artist: '', album: '   ' });

    expect(body).toStrictEqual({ title: 'Duvet' });
  });

  it('refuses a local listen without sending a request', async () => {
    const requested = vi.fn();
    server.use(
      http.post(POST_URL, () => {
        requested();
        return HttpResponse.json(wiredFixture[0]);
      }),
    );

    const result = await postScrobble(SESSION, { title: 'Duvet', visibility: 'local' });

    expect(result).toStrictEqual(err<ScrobbleError>({ kind: 'localOnly' }));
    expect(requested).not.toHaveBeenCalled();
  });

  it('surfaces the message of a 422', async () => {
    server.use(
      http.post(POST_URL, () =>
        HttpResponse.json({ error: "title can't be blank" }, { status: 422 }),
      ),
    );

    const result = await postScrobble(SESSION, { title: ' ' });

    expect(result).toStrictEqual(
      err({ kind: 'http', status: 422, message: "title can't be blank" }),
    );
  });
});

describe(listScrobbles, () => {
  it('sends the cursor and limit and returns the page with its cursors', async () => {
    server.use(
      http.get(LIST_URL, ({ request }) => {
        const url = new URL(request.url);

        expect(url.pathname).toBe('/api/v1/pleroma/accounts/a%2Fb/scrobbles');
        expect(url.searchParams.get('max_id')).toBe('5');
        expect(url.searchParams.get('limit')).toBe('2');

        const next = `<${ORIGIN}/api/v1/pleroma/accounts/a/scrobbles?max_id=2>; rel="next"`;
        const prev = `<${ORIGIN}/api/v1/pleroma/accounts/a/scrobbles?min_id=4>; rel="prev"`;
        return HttpResponse.json(wiredFixture, { headers: { Link: `${next}, ${prev}` } });
      }),
    );

    const result = await listScrobbles(SESSION, 'a/b', { cursor: { max_id: '5' }, limit: 2 });

    expect(result).toStrictEqual(
      ok({
        items: wiredFixture.map((item) => v.parse(ScrobbleSchema, item)),
        links: { next: { max_id: '2' }, prev: { min_id: '4' } },
      }),
    );
  });

  it('asks with no query when given no page', async () => {
    server.use(
      http.get(LIST_URL, ({ request }) => {
        expect(new URL(request.url).search).toBe('');

        return HttpResponse.json(pleromaFixture);
      }),
    );

    const result = await listScrobbles(SESSION, '1');

    expect(result).toStrictEqual(
      ok({
        items: pleromaFixture.map((item) => v.parse(ScrobbleSchema, item)),
        links: { next: null, prev: null },
      }),
    );
  });

  it('maps an already-aborted signal to the aborted error', async () => {
    server.use(http.get(LIST_URL, () => HttpResponse.json([])));
    const controller = new AbortController();
    controller.abort();

    const result = await listScrobbles(SESSION, '1', undefined, controller.signal);

    expect(result).toStrictEqual(err({ kind: 'aborted' }));
  });
});
