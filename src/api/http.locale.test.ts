/**
 * Tests that every `apiRequest` carries the active interface language as
 * `Accept-Language`, read per call and winning over a caller's header.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { apiRequest } from './http';
import { installFakeLocale } from '../test/i18n';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

const schema = v.object({ id: v.string() });

/** Answer `/x` with a body and record the `Accept-Language` it arrived with. */
function recordLanguages(): (string | null)[] {
  const seen: (string | null)[] = [];
  server.use(
    http.get(`${ORIGIN}/x`, ({ request }) => {
      seen.push(request.headers.get('Accept-Language'));

      return HttpResponse.json({ id: '1' });
    }),
  );

  return seen;
}

/** One GET of `/x`, with the caller's extra headers when given. */
async function get(headers?: Record<string, string>): Promise<void> {
  await apiRequest({
    origin: ORIGIN,
    path: '/x',
    schema,
    ...(headers === undefined ? {} : { headers }),
  });
}

describe('Accept-Language', () => {
  it('carries the active language', async () => {
    const seen = recordLanguages();
    installFakeLocale({}, 'de');

    await get();

    expect(seen).toStrictEqual(['de']);
  });

  it('is read on every call', async () => {
    const seen = recordLanguages();
    installFakeLocale({}, 'de');
    await get();
    installFakeLocale({}, 'ja');
    await get();

    expect(seen).toStrictEqual(['de', 'ja']);
  });

  it('overrides a caller-supplied Accept-Language', async () => {
    const seen = recordLanguages();
    installFakeLocale({}, 'de');

    await get({ 'Accept-Language': 'fr' });

    expect(seen).toStrictEqual(['de']);
  });
});
