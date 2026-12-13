/**
 * Tests for the scopes of app registration and the code exchange over the
 * shared MSW server: the usual ones unless others are named.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { ADMIN_SCOPES, exchangeCode, registerApp } from './oauth';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const REDIRECT_URI = `${ORIGIN}/auth/callback`;
const APP = { client_id: 'client-abc', client_secret: 'secret-xyz' };

/** Answers `POST` {@link path} with {@link answer}; the returned list collects each body sent. */
function capture(path: string, answer: Record<string, string>): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}${path}`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(answer);
    }),
  );
  return bodies;
}

describe('the admin scopes', () => {
  it('is the usual scopes plus admin read and write', () => {
    expect(ADMIN_SCOPES).toBe('read write follow push admin:read admin:write');
  });
});

describe(registerApp, () => {
  it.each([
    { scopes: undefined, sent: 'read write follow push' },
    { scopes: ADMIN_SCOPES, sent: ADMIN_SCOPES },
  ])('registers with $sent', async ({ scopes, sent }) => {
    const bodies = capture('/api/v1/apps', APP);

    await registerApp(ORIGIN, {
      appName: 'WiredFE',
      redirectUri: REDIRECT_URI,
      ...(scopes === undefined ? {} : { scopes }),
    });

    expect(bodies).toStrictEqual([expect.objectContaining({ scopes: sent })]);
  });
});

describe(exchangeCode, () => {
  it.each([
    { scopes: undefined, sent: 'read write follow push' },
    { scopes: ADMIN_SCOPES, sent: ADMIN_SCOPES },
  ])('exchanges the code asking for $sent', async ({ scopes, sent }) => {
    const bodies = capture('/oauth/token', { access_token: 'token-1' });

    await exchangeCode(ORIGIN, {
      app: APP,
      code: 'auth-code',
      redirectUri: REDIRECT_URI,
      ...(scopes === undefined ? {} : { scopes }),
    });

    expect(bodies).toStrictEqual([expect.objectContaining({ scope: sent })]);
  });
});
