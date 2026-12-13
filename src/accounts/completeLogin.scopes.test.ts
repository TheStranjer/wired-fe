/**
 * Tests for completing a login that asked for wider scopes: the exchange uses
 * that registration and those scopes, and the account keeps what was granted.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { createAccountStore } from './accountStore';
import { type LoginOutcome, completeLogin } from './completeLogin';
import { savePendingLogin } from './pendingLogin';
import { ADMIN_SCOPES } from '../api/oauth';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const REDIRECT_URI = `${ORIGIN}/auth/callback`;
const NOW = 1_700_000_000_000;
const STATE = '0123456789abcdef0123456789abcdef';
const ADMIN_APP = { client_id: 'client-admin', client_secret: 'secret-admin' };

/** The account `verify_credentials` answers with. */
const ACCOUNT_WIRE = {
  id: '109',
  username: 'lain',
  acct: 'lain',
  display_name: 'Lain',
  created_at: '2024-03-01T00:00:00.000Z',
  note: '',
  url: `${ORIGIN}/users/lain`,
  avatar: `${ORIGIN}/avi.png`,
  header: `${ORIGIN}/banner.png`,
  followers_count: 0,
  following_count: 0,
  statuses_count: 0,
};

/** A finished admin login: how it ended and the body of its code exchange. */
type Finished = { readonly outcome: LoginOutcome; readonly exchanged: unknown };

/** Completes an admin login whose token answer names {@link scope}. */
async function finish(scope: string): Promise<Finished> {
  let exchanged: unknown;
  server.use(
    http.post(`${ORIGIN}/oauth/token`, async ({ request }) => {
      exchanged = await request.json();
      return HttpResponse.json({ access_token: 'token-lain', scope });
    }),
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () => HttpResponse.json(ACCOUNT_WIRE)),
  );
  const stores = {
    apps: createStore('apps', memoryBackend()),
    login: createStore('login', memoryBackend()),
    accounts: createAccountStore(createStore('accounts', memoryBackend())),
  };
  stores.apps.set(`${ORIGIN} ${REDIRECT_URI} ${ADMIN_SCOPES}`, ADMIN_APP);
  savePendingLogin(stores.login, {
    origin: ORIGIN,
    state: STATE,
    redirectUri: REDIRECT_URI,
    createdAt: NOW,
    scopes: ADMIN_SCOPES,
  });
  const outcome = await completeLogin(stores, {
    search: `?code=auth-code&state=${STATE}`,
    appName: 'WiredFE',
    now: NOW,
  });
  return { outcome, exchanged };
}

describe(completeLogin, () => {
  it('exchanges the code with the admin app and the admin scopes', async () => {
    const { exchanged } = await finish(ADMIN_SCOPES);

    expect(exchanged).toMatchObject({ client_id: 'client-admin', scope: ADMIN_SCOPES });
  });

  it('stores the scopes the token answer names', async () => {
    const { outcome } = await finish('read admin:read');

    expect(outcome).toMatchObject({ account: { scopes: ['read', 'admin:read'] } });
  });

  it('stores the asked scopes when the token answer names none', async () => {
    const { outcome } = await finish('');

    expect(outcome).toMatchObject({ account: { scopes: ADMIN_SCOPES.split(' ') } });
  });
});
