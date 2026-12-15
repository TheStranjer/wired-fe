/**
 * Tests for the password login (decision 8) over the shared MSW server: a
 * token that proves out is stored as the active account, the app comes from
 * the login's cache, and a refused app registration, refused credentials or
 * refused verification each come back as a message that does not contain the
 * password.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { createAccountStore } from './accountStore';
import { passwordLogin } from './passwordLogin';
import { ADMIN_SCOPES, OAUTH_SCOPES } from '../api/oauth';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { ORIGIN, mockRegistration } from '../test/registrationServer';
import { server } from '../test/server';

const PARAMS = {
  origin: ORIGIN,
  redirectUri: `${ORIGIN}/`,
  appName: 'WiredFE',
  username: 'lain',
  password: 'correct horse',
  now: 1_700_000_000_000,
};

/** Fresh in-memory stores. */
function makeStores() {
  const backend = memoryBackend();
  return {
    apps: createStore('apps', backend),
    accounts: createAccountStore(createStore('accounts', backend)),
  };
}

describe(passwordLogin, () => {
  it('stores the verified account as the active one', async () => {
    mockRegistration({ appToken: { body: { access_token: 'user-token', expires_in: 60 } } });
    const stores = makeStores();

    const outcome = await passwordLogin(stores, PARAMS);

    expect(outcome).toMatchObject({
      kind: 'ok',
      account: {
        key: `${ORIGIN}#109`,
        handle: 'lain@wired.example',
        token: 'user-token',
        expiresAt: PARAMS.now + 60_000,
      },
    });
    expect(stores.accounts.activeKey()).toBe(`${ORIGIN}#109`);
  });

  it('asks for the given scopes under their own app and stores them', async () => {
    const registered: unknown[] = [];
    const asked: unknown[] = [];
    mockRegistration();
    server.use(
      http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
        registered.push(await request.json());

        return HttpResponse.json({ client_id: 'admin-cid', client_secret: 'admin-secret' });
      }),
      http.post(`${ORIGIN}/oauth/token`, async ({ request }) => {
        asked.push(await request.json());

        return HttpResponse.json({ access_token: 'wide-token' });
      }),
    );
    const stores = makeStores();

    const outcome = await passwordLogin(stores, { ...PARAMS, scopes: ADMIN_SCOPES });

    expect(registered).toMatchObject([{ scopes: ADMIN_SCOPES }]);
    expect(asked).toMatchObject([{ client_id: 'admin-cid', scope: ADMIN_SCOPES }]);
    expect(outcome).toMatchObject({
      kind: 'ok',
      account: { token: 'wide-token', scopes: ADMIN_SCOPES.split(' ') },
    });
  });

  it('asks for the usual scopes when none are given', async () => {
    let asked: unknown = null;
    mockRegistration();
    server.use(
      http.post(`${ORIGIN}/oauth/token`, async ({ request }) => {
        asked = await request.json();

        return HttpResponse.json({ access_token: 'user-token' });
      }),
    );

    await passwordLogin(makeStores(), PARAMS);

    expect(asked).toMatchObject({ scope: OAUTH_SCOPES });
  });

  it.each([
    { name: 'the app registration', answers: { app: { status: 500, body: { error: 'down' } } } },
    {
      name: 'the credentials',
      answers: { appToken: { status: 400, body: { error: 'Invalid credentials' } } },
    },
    {
      name: 'the verification',
      answers: { verify: { status: 401, body: { error: 'The access token is invalid' } } },
    },
  ])('says so when $name are refused, and stores nothing', async ({ answers }) => {
    mockRegistration(answers);
    const stores = makeStores();

    const outcome = await passwordLogin(stores, PARAMS);

    const text = JSON.stringify(outcome);

    expect(text).toMatch(/^\{"kind":"error","message":"Login failed: HTTP \d+: /u);
    expect(text).not.toContain('correct horse');
    expect(stores.accounts.list()).toHaveLength(0);
  });
});
