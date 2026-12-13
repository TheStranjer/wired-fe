/**
 * Tests for starting a login with wider scopes: they reach the authorize URL
 * and the pending login, and without them both stay as before.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { beginLogin } from './beginLogin';
import { type PendingLogin, readPendingLogin } from './pendingLogin';
import { ADMIN_SCOPES, OAUTH_SCOPES } from '../api/oauth';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const NOW = 1_700_000_000_000;

/** What one started login asked the authorize page for and kept for the callback. */
type Started = { readonly scope: string | null; readonly pending: PendingLogin | null };

/** Starts a login with {@link scopes} against a mocked registration. */
async function start(scopes?: string): Promise<Started> {
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, () =>
      HttpResponse.json({ client_id: 'cid-1', client_secret: 'csecret-1' }),
    ),
  );
  const stores = {
    apps: createStore('apps', memoryBackend()),
    login: createStore('login', memoryBackend()),
  };
  const result = await beginLogin(stores, {
    origin: ORIGIN,
    redirectUri: `${ORIGIN}/auth/callback`,
    appName: 'WiredFE',
    now: NOW,
    ...(scopes === undefined ? {} : { scopes }),
  });
  if (!result.ok) {
    expect.fail('expected beginLogin to succeed');
  }
  const scope = new URL(result.value).searchParams.get('scope');
  return { scope, pending: readPendingLogin(stores.login, NOW) };
}

describe(beginLogin, () => {
  it('asks for the admin scopes and keeps them on the pending login', async () => {
    const started = await start(ADMIN_SCOPES);

    expect(started.scope).toBe(ADMIN_SCOPES);
    expect(started.pending?.scopes).toBe(ADMIN_SCOPES);
  });

  it('asks for the usual scopes and keeps none when none are given', async () => {
    const started = await start();

    expect(started.scope).toBe(OAUTH_SCOPES);
    expect(started.pending).not.toHaveProperty('scopes');
  });
});
