/**
 * Tests for the Matrix part of starting a login (decision 20): the app
 * registration and the authorize request ask for `urn:matrix:client:api:*` and
 * `urn:matrix:client:device:<deviceId>` only when the instance has the
 * `matrix` capability, with a device id made for this sign-in, and a cached
 * registration made without those scopes is replaced.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { authorizeUrl, beginLogin } from './beginLogin';
import { readPendingLogin } from './pendingLogin';
import { OAUTH_SCOPES } from '../api/oauth';
import { isRecord } from '../lib/guards';
import { type Store, createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const REDIRECT_URI = `${ORIGIN}/auth/callback`;
const NOW = 1_700_000_000_000;
const MATRIX = { baseUrl: ORIGIN };

/** Answers app registration, handing the scopes it was asked for to {@link scopes}. */
function mockRegistration(scopes: string[]): void {
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
      const body: unknown = await request.json();
      scopes.push(isRecord(body) ? String(body['scopes']) : '');
      return HttpResponse.json({ client_id: `cid-${String(scopes.length)}`, client_secret: 's' });
    }),
  );
}

/** Fresh stores over in-memory backends. */
function makeStores(): { readonly apps: Store; readonly login: Store } {
  return {
    apps: createStore('apps', memoryBackend()),
    login: createStore('login', memoryBackend()),
  };
}

/** The scope of the authorize URL a successful login start returned. */
async function authorizeScope(
  stores: { readonly apps: Store; readonly login: Store },
  matrix: { readonly baseUrl: string } | null | undefined,
): Promise<string | null> {
  const started = await beginLogin(stores, {
    origin: ORIGIN,
    redirectUri: REDIRECT_URI,
    appName: 'WiredFE',
    now: NOW,
    ...(matrix === undefined ? {} : { matrix }),
  });
  if (!started.ok) {
    expect.fail('expected beginLogin to succeed');
  }
  return new URL(started.value).searchParams.get('scope');
}

describe(authorizeUrl, () => {
  it('asks for the scope it is given instead of the default', () => {
    const raw = authorizeUrl({
      origin: ORIGIN,
      clientId: 'cid',
      redirectUri: REDIRECT_URI,
      state: 's',
      scope: 'read urn:matrix:client:api:*',
    });

    expect(new URL(raw).searchParams.get('scope')).toBe('read urn:matrix:client:api:*');
  });
});

describe('beginLogin with Matrix', () => {
  it('adds the Matrix API and device scopes to the registration and the authorize request', async () => {
    const registered: string[] = [];
    mockRegistration(registered);
    const stores = makeStores();

    const scope = await authorizeScope(stores, MATRIX);
    const pending = readPendingLogin(stores.login, NOW);

    const deviceId = pending?.matrix?.deviceId ?? '';
    const expected = `${OAUTH_SCOPES} urn:matrix:client:api:* urn:matrix:client:device:${deviceId}`;

    expect(deviceId).toMatch(/^[A-Z0-9]{10}$/);
    expect(pending?.matrix?.baseUrl).toBe(ORIGIN);
    expect(scope).toBe(expected);
    expect(registered).toStrictEqual([expected]);
  });

  it('asks for the base scopes only when the instance has no Matrix', async () => {
    const registered: string[] = [];
    mockRegistration(registered);

    await expect(authorizeScope(makeStores(), null)).resolves.toBe(OAUTH_SCOPES);
    await expect(authorizeScope(makeStores(), undefined)).resolves.toBe(OAUTH_SCOPES);
    expect(registered).toStrictEqual([OAUTH_SCOPES, OAUTH_SCOPES]);
  });

  it('makes a new device id for every sign-in', async () => {
    mockRegistration([]);
    const stores = makeStores();

    await authorizeScope(stores, MATRIX);
    const first = readPendingLogin(stores.login, NOW)?.matrix?.deviceId;
    await authorizeScope(stores, MATRIX);
    const second = readPendingLogin(stores.login, NOW)?.matrix?.deviceId;

    expect(first).not.toBe(second);
  });

  it('registers the app again with the Matrix scopes when the cached one was made without them', async () => {
    const registered: string[] = [];
    mockRegistration(registered);
    const stores = makeStores();

    await authorizeScope(stores, null);
    await authorizeScope(stores, MATRIX);
    await authorizeScope(stores, MATRIX);

    expect(registered).toHaveLength(2);
    expect(registered[1]).toContain('urn:matrix:client:api:*');
  });

  it('keeps using a cached app that was registered with the Matrix scopes, also for a plain login', async () => {
    const registered: string[] = [];
    mockRegistration(registered);
    const stores = makeStores();

    await authorizeScope(stores, MATRIX);
    await authorizeScope(stores, null);

    expect(registered).toHaveLength(1);
  });
});
