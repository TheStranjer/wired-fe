/**
 * Tests for the shared `wired` settings endpoint over the MSW server: GET
 * reads the default timeline out of an object that holds Droid's keys too,
 * PATCH sends that one key, and the refusals are typed.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { getSharedSettings, patchDefaultTimeline } from './sharedSettings';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';

const URL = `${ORIGIN}/api/v1/pleroma/settings/wired`;

const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** Answers GET and PATCH with {@link status} and {@link body}; returns the requests seen. */
function serve(status: number, body: JsonBodyType): Request[] {
  const seen: Request[] = [];
  const answer = ({ request }: { request: Request }): Response => {
    seen.push(request.clone());
    return HttpResponse.json(body, { status });
  };
  server.use(http.get(URL, answer), http.patch(URL, answer));
  return seen;
}

describe(getSharedSettings, () => {
  it('reads the default timeline', async () => {
    serve(200, { default_timeline: 'connected', theme: 'dark' });

    await expect(getSharedSettings(SESSION)).resolves.toStrictEqual(
      ok({ defaultTimeline: 'connected' }),
    );
  });

  it.each([
    ['other keys only', { theme: 'dark' }],
    ['a value it does not know', { default_timeline: 'bubble' }],
    ['a value that is no word', { default_timeline: 7 }],
  ])('reads null from %s', async (_name, body) => {
    serve(200, body);

    await expect(getSharedSettings(SESSION)).resolves.toStrictEqual(ok({ defaultTimeline: null }));
  });

  it('maps 404 to unsupported', async () => {
    serve(404, { error: 'Not found' });

    await expect(getSharedSettings(SESSION)).resolves.toStrictEqual(err({ kind: 'unsupported' }));
  });
});

describe(patchDefaultTimeline, () => {
  it('patches that one key and nothing else', async () => {
    const seen = serve(200, { default_timeline: 'local', theme: 'dark' });

    await expect(patchDefaultTimeline(SESSION, 'local')).resolves.toStrictEqual(
      ok({ defaultTimeline: 'local' }),
    );

    expect(seen.map((request) => request.method)).toStrictEqual(['PATCH']);
    await expect(seen[0]?.text()).resolves.toBe('{"default_timeline":"local"}');
  });

  it('maps 403 to forbidden', async () => {
    serve(403, { error: 'Insufficient permissions' });

    await expect(patchDefaultTimeline(SESSION, 'local')).resolves.toStrictEqual(
      err({ kind: 'forbidden' }),
    );
  });
});
