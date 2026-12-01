/**
 * Tests for the Matrix part of the password login (decision 20) over the
 * shared MSW server: with the `matrix` capability the app and the token
 * request ask for the Matrix scopes of a fresh 10-character device id and
 * `whoami` binds the account; without it nothing Matrix is asked or called;
 * a failed or mismatched `whoami` keeps the fedi session with `matrix: null`
 * and one notice.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { createAccountStore } from './accountStore';
import { passwordLogin } from './passwordLogin';
import { OAUTH_SCOPES } from '../api/oauth';
import { isRecord } from '../lib/guards';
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

const MATRIX = { baseUrl: ORIGIN };

/** Fresh in-memory stores. */
function makeStores() {
  const backend = memoryBackend();
  return {
    apps: createStore('apps', backend),
    accounts: createAccountStore(createStore('accounts', backend)),
  };
}

/** What the instance saw of the login's scopes and `whoami` calls. */
type Seen = { appScopes: string[]; tokenScopes: string[]; whoami: number };

/** Answers registration, the token request and `whoami` (naming {@link device}, or failing when null). */
function mockInstance(device: (asked: string) => string | null): Seen {
  const seen: Seen = { appScopes: [], tokenScopes: [], whoami: 0 };
  mockRegistration({ appToken: { body: { access_token: 'user-token' } } });
  server.use(
    http.post(`${ORIGIN}/api/v1/apps`, async ({ request }) => {
      const body: unknown = await request.json();
      seen.appScopes.push(isRecord(body) ? String(body['scopes']) : '');
      return HttpResponse.json({ client_id: 'cid', client_secret: 'csecret' });
    }),
    http.post(`${ORIGIN}/oauth/token`, async ({ request }) => {
      const body: unknown = await request.json();
      seen.tokenScopes.push(isRecord(body) ? String(body['scope']) : '');
      return HttpResponse.json({ access_token: 'user-token' });
    }),
    http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, () => {
      seen.whoami += 1;
      const asked = seen.tokenScopes.join(' ').split('urn:matrix:client:device:')[1] ?? '';
      const answered = device(asked);

      return answered === null
        ? HttpResponse.json({ errcode: 'M_UNKNOWN' }, { status: 500 })
        : HttpResponse.json({ user_id: '@lain:wired.example', device_id: answered });
    }),
  );
  return seen;
}

describe('passwordLogin with Matrix', () => {
  it('asks for the Matrix scopes and binds the account to the device', async () => {
    const seen = mockInstance((asked) => asked);
    const stores = makeStores();

    const outcome = await passwordLogin(stores, { ...PARAMS, matrix: MATRIX });

    const deviceId = outcome.kind === 'ok' ? outcome.account.matrix?.deviceId : undefined;

    expect(deviceId).toMatch(/^[A-Z0-9]{10}$/u);
    expect(seen.tokenScopes).toStrictEqual([
      `${OAUTH_SCOPES} urn:matrix:client:api:* urn:matrix:client:device:${String(deviceId)}`,
    ]);
    expect(seen.appScopes).toStrictEqual(seen.tokenScopes);
    expect(outcome).toMatchObject({
      kind: 'ok',
      account: { matrix: { userId: '@lain:wired.example', deviceId } },
    });
    expect(outcome).not.toHaveProperty('notice');
  });

  it('keeps the fedi account with no Matrix and a notice when whoami fails', async () => {
    mockInstance(() => null);
    const stores = makeStores();

    const outcome = await passwordLogin(stores, { ...PARAMS, matrix: MATRIX });

    expect(outcome).toMatchObject({
      kind: 'ok',
      account: { matrix: null, handle: 'lain@wired.example' },
      notice: expect.stringContaining('lain@wired.example') as unknown,
    });
    expect(stores.accounts.list()).toHaveLength(1);
    expect(stores.accounts.list()[0]?.matrix).toBeNull();
  });

  it('keeps no Matrix when whoami names another device', async () => {
    mockInstance(() => 'OTHERDEVICE');

    const outcome = await passwordLogin(makeStores(), { ...PARAMS, matrix: MATRIX });

    expect(outcome).toMatchObject({ kind: 'ok', account: { matrix: null } });
    expect(outcome).toHaveProperty('notice');
  });

  it.each([{ matrix: null }, {}])(
    'asks for the plain scopes and calls no Matrix endpoint without the capability (%o)',
    async (extra) => {
      const seen = mockInstance(() => null);

      const outcome = await passwordLogin(makeStores(), { ...PARAMS, ...extra });

      expect(seen.tokenScopes).toStrictEqual([OAUTH_SCOPES]);
      expect(seen.whoami).toBe(0);
      expect(outcome).toMatchObject({ kind: 'ok', account: { matrix: null } });
      expect(outcome).not.toHaveProperty('notice');
    },
  );
});
