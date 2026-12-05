/** Tests for reading the account's posting language from `verify_credentials`. */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { postingPreference } from './postingPreference';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';

const ORIGIN = 'https://wired.example';
const SESSION = { origin: ORIGIN, token: 'token-1' };

/** Answer `verify_credentials` with {@link body}. */
function serve(body: Record<string, unknown>, code = 200): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () =>
      HttpResponse.json(body, { status: code }),
    ),
  );
}

describe(postingPreference, () => {
  it('reads source.language', async () => {
    serve({ id: '1', source: { privacy: 'public', language: 'de' } });

    await expect(postingPreference(SESSION)).resolves.toStrictEqual(ok('de'));
  });

  it.each([
    ['no source', {}],
    ['a null source', { source: null }],
    ['no language', { source: {} }],
    ['a null language', { source: { language: null } }],
  ])('answers null for %s', async (_name, body) => {
    serve(body);

    await expect(postingPreference(SESSION)).resolves.toStrictEqual(ok(null));
  });

  it('answers the refusal', async () => {
    serve({ error: 'No' }, 401);

    await expect(postingPreference(SESSION)).resolves.toStrictEqual(
      err({ kind: 'http', status: 401, message: 'No' }),
    );
  });
});
