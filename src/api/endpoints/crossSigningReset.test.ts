/**
 * Tests for the cross-signing reset approval (WFE-356): the request it sends
 * and the answer and failures it maps.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { approveCrossSigningReset } from './crossSigningReset';
import { server } from '../../test/server';

const ORIGIN = 'https://wired.example';
const SESSION = { origin: ORIGIN, token: 'tok' };
const ENDPOINT = `${ORIGIN}/api/v1/wired/matrix/cross_signing_reset`;

/** Serves {@link status} with {@link body} and records the request. */
function serve(status: number, body: unknown): { auth: string | null; body: unknown }[] {
  const seen: { auth: string | null; body: unknown }[] = [];
  server.use(
    http.post(ENDPOINT, async ({ request }) => {
      seen.push({ auth: request.headers.get('Authorization'), body: await request.json() });
      return HttpResponse.json(body as Record<string, unknown>, { status });
    }),
  );
  return seen;
}

describe(approveCrossSigningReset, () => {
  it('posts an empty body with the token and returns when the approval ends', async () => {
    const seen = serve(200, { expires_at: '2026-11-30T12:10:00Z' });

    await expect(approveCrossSigningReset(SESSION, null)).resolves.toStrictEqual({
      ok: true,
      value: '2026-11-30T12:10:00Z',
    });
    expect(seen).toStrictEqual([{ auth: 'Bearer tok', body: {} }]);
  });

  it('sends the two-factor code as mfa_code', async () => {
    const seen = serve(200, { expires_at: 'later' });

    await approveCrossSigningReset(SESSION, '123456');

    expect(seen).toMatchObject([{ body: { mfa_code: '123456' } }]);
  });

  it('returns the http error of a refusal', async () => {
    serve(404, { error: 'no matrix identity' });

    await expect(approveCrossSigningReset(SESSION, null)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 404 },
    });
  });
});
