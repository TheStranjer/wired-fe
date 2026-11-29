/**
 * Tests for completing an OAuth login that asked for Matrix (decision 20)
 * over the shared MSW server: the token exchange asks for the Matrix scopes of
 * the pending device id, `whoami` binds the account to Matrix when it names
 * that device, and a failed or mismatched `whoami` keeps the fedi session,
 * leaves `matrix` null and says so once.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { createAccountStore } from './accountStore';
import { type LoginOutcome, completeLogin } from './completeLogin';
import { type PendingLogin, readPendingLogin, savePendingLogin } from './pendingLogin';
import { scopesFor } from '../api/oauthScopes';
import { isRecord } from '../lib/guards';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';
const REDIRECT_URI = `${ORIGIN}/auth/callback`;
const NOW = 1_700_000_000_000;
const STATE = '0123456789abcdef0123456789abcdef';
const DEVICE_ID = 'ABC1234';

const PENDING: PendingLogin = {
  origin: ORIGIN,
  state: STATE,
  redirectUri: REDIRECT_URI,
  createdAt: NOW,
  matrix: { baseUrl: ORIGIN, deviceId: DEVICE_ID },
};

const ACCOUNT_WIRE = {
  id: '109',
  username: 'lain',
  acct: 'lain',
  fqn: 'lain@wired.example',
  display_name: 'Lain',
  created_at: '2024-03-01T00:00:00.000Z',
  note: '<p>hi</p>',
  url: `${ORIGIN}/users/lain`,
  avatar: `${ORIGIN}/avi.png`,
  header: `${ORIGIN}/banner.png`,
  followers_count: 42,
  following_count: 17,
  statuses_count: 12,
};

/** The stores of a login that asked for Matrix, with the app already registered with the Matrix scopes. */
function makeStores(): Parameters<typeof completeLogin>[0] {
  const stores = {
    apps: createStore('apps', memoryBackend()),
    login: createStore('login', memoryBackend()),
    accounts: createAccountStore(createStore('accounts', memoryBackend())),
  };
  stores.apps.set(`${ORIGIN} ${REDIRECT_URI}`, {
    client_id: 'client-abc',
    client_secret: 'secret-xyz',
    matrix: true,
  });
  savePendingLogin(stores.login, PENDING);
  return stores;
}

/** Answers the token exchange, handing the scope it was asked for to {@link seen}. */
function mockToken(seen: string[]): void {
  server.use(
    http.post(`${ORIGIN}/oauth/token`, async ({ request }) => {
      const body: unknown = await request.json();
      seen.push(isRecord(body) ? String(body['scope']) : '');
      return HttpResponse.json({ access_token: 'token-lain' });
    }),
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () => HttpResponse.json(ACCOUNT_WIRE)),
  );
}

/** Answers `whoami` with a device and user id. */
function mockWhoami(deviceId: string): void {
  server.use(
    http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, ({ request }) => {
      expect(request.headers.get('Authorization')).toBe('Bearer token-lain');

      return HttpResponse.json({ user_id: '@lain:wired.example', device_id: deviceId });
    }),
  );
}

/** Runs the flow on a fresh set of stores and answers both. */
async function run(): Promise<{
  readonly outcome: LoginOutcome;
  readonly stores: ReturnType<typeof makeStores>;
}> {
  const stores = makeStores();
  const outcome = await completeLogin(stores, {
    search: `?code=auth-code&state=${STATE}`,
    appName: 'WiredFE',
    now: NOW,
  });
  return { outcome, stores };
}

describe('completeLogin with Matrix', () => {
  it('exchanges the code with the Matrix scopes and stores the identity whoami confirms', async () => {
    const scopes: string[] = [];
    mockToken(scopes);
    mockWhoami(DEVICE_ID);

    const { outcome, stores } = await run();

    expect(scopes).toStrictEqual([scopesFor(DEVICE_ID)]);
    expect(outcome).toMatchObject({
      kind: 'ok',
      account: { matrix: { userId: '@lain:wired.example', deviceId: DEVICE_ID } },
    });
    expect(outcome).not.toHaveProperty('notice');
    expect(stores.accounts.list()[0]?.matrix).toStrictEqual({
      userId: '@lain:wired.example',
      deviceId: DEVICE_ID,
    });
    expect(readPendingLogin(stores.login, NOW)).toBeNull();
  });

  it('keeps the fedi session with matrix null and one notice when whoami names another device', async () => {
    mockToken([]);
    mockWhoami('SOMEOTHER1');

    const { outcome, stores } = await run();

    expect(outcome).toMatchObject({
      kind: 'ok',
      account: { handle: 'lain@wired.example', matrix: null },
      notice:
        'Matrix is unavailable for @lain@wired.example; it is signed in without it. Type /matrix enable to try again.',
    });
    expect(stores.accounts.list()[0]?.matrix).toBeNull();
    expect(stores.accounts.activeKey()).toBe(`${ORIGIN}#109`);
  });

  it('keeps the fedi session with matrix null and one notice when whoami fails', async () => {
    mockToken([]);
    server.use(
      http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, () =>
        HttpResponse.json({ errcode: 'M_UNKNOWN_TOKEN', error: 'Unknown token' }, { status: 401 }),
      ),
    );

    const { outcome, stores } = await run();

    expect(outcome).toMatchObject({ kind: 'ok', account: { matrix: null } });
    expect(outcome).toHaveProperty('notice');
    expect(stores.accounts.list()).toHaveLength(1);
  });

  it('keeps the fedi session when whoami answers without a device id', async () => {
    mockToken([]);
    server.use(
      http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, () =>
        HttpResponse.json({ user_id: '@lain:wired.example' }),
      ),
    );

    const { outcome } = await run();

    expect(outcome).toMatchObject({ kind: 'ok', account: { matrix: null } });
    expect(outcome).toHaveProperty('notice');
  });
});
