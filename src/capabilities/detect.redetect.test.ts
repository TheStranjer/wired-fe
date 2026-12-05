/**
 * Tests for re-detection (decision 5): it answers what connect would when
 * every document answers or is refused, and fails when one is lost to a fault
 * that may pass, so nothing known is replaced by less.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { redetectInstance } from './detect';
import { NODEINFO_REL_21 } from '../api/nodeinfo';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

/** Serves NodeInfo and both instance documents, {@link v1} and {@link v2} as given. */
function serve(v1: Response, v2: Response): void {
  const href = `${ORIGIN}/nodeinfo/2.1`;
  server.use(
    http.get(`${ORIGIN}/.well-known/nodeinfo`, () =>
      HttpResponse.json({ links: [{ rel: NODEINFO_REL_21, href }] }),
    ),
    http.get(href, () => HttpResponse.json({ version: '2.1', software: { name: 'Wired' } })),
    http.get(`${ORIGIN}/api/v1/instance`, () => v1),
    http.get(`${ORIGIN}/api/v2/instance`, () => v2),
  );
}

/** A readable instance document. */
function readable(): Response {
  return HttpResponse.json({ title: 'Lounge', version: '2.7.2' });
}

/** An answer with {@link status} and an error body. */
function refused(status: number): Response {
  return HttpResponse.json({ error: 'no' }, { status });
}

describe(redetectInstance, () => {
  it('reads the instance, a refused document counting as absent', async () => {
    serve(readable(), refused(404));

    await expect(redetectInstance(ORIGIN)).resolves.toMatchObject({
      ok: true,
      value: { origin: ORIGIN, title: 'Lounge' },
    });
  });

  it.each([
    ['a 5xx', refused(502), 'http'],
    ['a network failure', HttpResponse.error(), 'network'],
    ['an unreadable body', HttpResponse.json({ nonsense: true }), 'parse'],
    ['a rate limit', refused(429), 'rate-limited'],
  ])('fails when an instance document is lost to %s', async (_fault, answer, kind) => {
    serve(answer, readable());

    await expect(redetectInstance(ORIGIN)).resolves.toMatchObject({ ok: false, error: { kind } });
  });
});
