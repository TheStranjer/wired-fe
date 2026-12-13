/**
 * Tests for the app cache's scopes (decision 8): the usual scopes keep the
 * key apps were cached under before scopes could vary, and wider ones are a
 * registration of their own.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { cachedApp, forgetApp, getOrRegisterApp } from './appCache';
import { ADMIN_SCOPES, OAUTH_SCOPES } from '../api/oauth';
import { ok } from '../lib/result';
import { type Store, createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const REDIRECT_URI = `${ORIGIN}/auth/callback`;
const WHERE = { origin: ORIGIN, redirectUri: REDIRECT_URI };
const DEFAULT_APP = { client_id: 'client-default', client_secret: 'secret-default' };
const ADMIN_APP = { client_id: 'client-admin', client_secret: 'secret-admin' };

/** An app store holding the default registration under the scope-less key. */
function storeWithDefaultApp(): Store {
  const store = createStore('apps', memoryBackend());
  store.set(`${ORIGIN} ${REDIRECT_URI}`, DEFAULT_APP);
  return store;
}

/** Answers registration with the admin client; the returned list collects each body sent. */
function mockRegistration(): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(ADMIN_APP);
    }),
  );
  return bodies;
}

describe('the app cache and scopes', () => {
  it('finds an app cached under the old key for the usual scopes', async () => {
    const store = storeWithDefaultApp();

    const found = await getOrRegisterApp(store, {
      ...WHERE,
      appName: 'WiredFE',
      scopes: OAUTH_SCOPES,
    });

    expect(found).toStrictEqual(ok(DEFAULT_APP));
    expect(cachedApp(store, WHERE)).toStrictEqual(DEFAULT_APP);
  });

  it('registers anew with the admin scopes and caches that apart', async () => {
    const store = storeWithDefaultApp();
    const bodies = mockRegistration();

    const found = await getOrRegisterApp(store, {
      ...WHERE,
      appName: 'WiredFE',
      scopes: ADMIN_SCOPES,
    });

    expect(found).toStrictEqual(ok(ADMIN_APP));
    expect(bodies).toStrictEqual([expect.objectContaining({ scopes: ADMIN_SCOPES })]);
    expect(cachedApp(store, { ...WHERE, scopes: ADMIN_SCOPES })).toStrictEqual(ADMIN_APP);
    expect(cachedApp(store, WHERE)).toStrictEqual(DEFAULT_APP);
  });

  it('forgets the admin app alone', () => {
    const store = storeWithDefaultApp();
    store.set(`${ORIGIN} ${REDIRECT_URI} ${ADMIN_SCOPES}`, ADMIN_APP);

    forgetApp(store, { ...WHERE, scopes: ADMIN_SCOPES });

    expect(cachedApp(store, { ...WHERE, scopes: ADMIN_SCOPES })).toBeUndefined();
    expect(cachedApp(store, WHERE)).toStrictEqual(DEFAULT_APP);
  });
});
