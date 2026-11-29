/**
 * Startup finishing a login that asked for Matrix (decision 20): when
 * `whoami` does not confirm the device, the account is still logged in and
 * the status window gets one more line saying Matrix is unavailable for it.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { type StartupDeps, runStartup } from './startup';
import { createAccountStore } from '../accounts/accountStore';
import { savePendingLogin } from '../accounts/pendingLogin';
import { createSyncStore } from '../accounts/syncPrefs';
import type { Dispatch } from '../state/StateContext';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { server } from '../test/server';

const ORIGIN = 'https://l.example';
const REDIRECT_URI = 'https://fe.example/';
const STATE = '0123456789abcdef0123456789abcdef';
const NOW = new Date('2026-11-15T09:00:00.000Z');

/** What `verify_credentials` answers with: the twelve account fields. */
const ACCOUNT_WIRE = {
  id: '109',
  username: 'lain',
  acct: 'lain',
  fqn: 'lain@l.example',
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

/** The texts startup printed, in order. */
async function printedBy(): Promise<readonly string[]> {
  const apps = createStore('apps', memoryBackend());
  apps.set(`${ORIGIN} ${REDIRECT_URI}`, { client_id: 'c', client_secret: 's', matrix: true });
  const login = createStore('login', memoryBackend());
  savePendingLogin(login, {
    origin: ORIGIN,
    state: STATE,
    redirectUri: REDIRECT_URI,
    createdAt: NOW.getTime(),
    matrix: { baseUrl: ORIGIN, deviceId: 'ABCDE12345' },
  });
  const dispatch = vi.fn<Dispatch>();
  const deps: StartupDeps = {
    dispatch,
    stores: {
      apps,
      login,
      accounts: createAccountStore(createStore('accounts', memoryBackend())),
      settings: createStore('settings', null),
      sync: createSyncStore(createStore('sync', null)),
      profiles: createStore('profiles', null),
    },
    config: { appName: 'WIRED', instances: { mode: 'same-origin' } },
    now: () => NOW,
    location: {
      search: `?code=auth-code&state=${STATE}`,
      pathname: '/',
      hash: '',
      replaceUrl: vi.fn(),
    },
    detect: async () =>
      await Promise.resolve({ ok: false, error: { kind: 'network', message: 'down' } }),
  };

  await runStartup(deps);

  return dispatch.mock.calls
    .map(([action]) => action)
    .flatMap((action) => (action.type === 'print' ? [action.text] : []));
}

describe(runStartup, () => {
  it('says once that Matrix is unavailable when the login asked for it and whoami failed', async () => {
    server.use(
      http.post(`${ORIGIN}/oauth/token`, () => HttpResponse.json({ access_token: 'token-l' })),
      http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () =>
        HttpResponse.json(ACCOUNT_WIRE),
      ),
      http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, () =>
        HttpResponse.json({ errcode: 'M_UNKNOWN_TOKEN', error: 'nope' }, { status: 401 }),
      ),
    );

    const texts = await printedBy();

    const notice =
      'Matrix is unavailable for @lain@l.example; it is signed in without it. Type /matrix enable to try again.';

    expect(texts).toContain(`Logged in to ${ORIGIN} as @lain@l.example`);
    expect(texts.filter((text) => text === notice)).toHaveLength(1);
  });
});
