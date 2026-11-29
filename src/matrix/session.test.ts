/**
 * Tests for the Matrix session of an account: no identity or no capability
 * gives none, an identity gives one bound to the account, a Matrix
 * `M_UNKNOWN_TOKEN` refreshes once, a failed refresh expires the account, and
 * signing out drops the session. The homeserver is served by MSW.
 */
import { HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { matrixSessionFor } from './session';
import { ok } from '../lib/result';
import {
  GOOD,
  IDENTITY,
  MATRIX_PROFILE,
  WHOAMI,
  matrixSetup,
  serveWhoami,
} from '../test/matrixSession';
import {
  EXPIRED_LINE,
  ORIGIN,
  newPair,
  serveRefresh,
  setup,
  statusLines,
} from '../test/refreshHarness';

describe(matrixSessionFor, () => {
  it('is null for an account without a Matrix identity', () => {
    const { deps, key } = setup();
    deps.dispatch({ type: 'profile', profile: MATRIX_PROFILE });

    expect(matrixSessionFor(deps, key)).toBeNull();
  });

  it('is null when the instance has lost the matrix capability', () => {
    const { deps, key } = matrixSetup(false);

    expect(matrixSessionFor(deps, key)).toBeNull();
  });

  it('is null for an account that is not signed in', () => {
    const { deps } = matrixSetup();

    expect(matrixSessionFor(deps, 'https://other.example#9')).toBeNull();
  });

  it('is the account identity on its homeserver', () => {
    const { deps, key } = matrixSetup();

    const session = matrixSessionFor(deps, key);

    expect(session).toMatchObject({ accountKey: key, baseUrl: ORIGIN, ...IDENTITY });
  });

  it('sends requests as the account without refreshing a good token', async () => {
    const { deps, key } = matrixSetup();
    serveWhoami();
    const refresh = serveRefresh(newPair);
    deps.refresher?.accounts.updateTokens(key, {
      token: GOOD,
      refreshToken: 'refresh-1',
      expiresAt: null,
    });

    const result = await matrixSessionFor(deps, key)?.request(WHOAMI);

    expect(result).toStrictEqual(ok({ user_id: IDENTITY.userId }));
    expect(refresh.requests()).toBe(0);
  });

  it('refreshes once on M_UNKNOWN_TOKEN and retries with the new token', async () => {
    const { deps, key, accounts } = matrixSetup();
    serveWhoami();
    const refresh = serveRefresh(newPair);
    const session = matrixSessionFor(deps, key);

    const first = await session?.request(WHOAMI);
    const second = await session?.request(WHOAMI);

    expect(first).toStrictEqual(ok({ user_id: IDENTITY.userId }));
    expect(second).toStrictEqual(ok({ user_id: IDENTITY.userId }));
    expect(refresh.requests()).toBe(1);
    expect(accounts.get(key)?.token).toBe(GOOD);
  });

  it('expires the account when the refresh fails', async () => {
    const { deps, key, actions } = matrixSetup();
    serveWhoami();
    serveRefresh(() => HttpResponse.json({ error: 'invalid_grant' }, { status: 400 }));

    const result = await matrixSessionFor(deps, key)?.request(WHOAMI);

    expect(result).toMatchObject({ ok: false, error: { kind: 'matrix', status: 401 } });
    expect(actions.filter((action) => action.type === 'accountExpired')).toStrictEqual([
      { type: 'accountExpired', accountKey: key },
    ]);
    expect(statusLines(actions)).toStrictEqual([EXPIRED_LINE]);
  });

  it('drops the session when the account signs out', async () => {
    const { deps, key, accounts } = matrixSetup();
    const kept = matrixSessionFor(deps, key);

    accounts.remove(key);
    deps.dispatch({ type: 'accounts', accounts: accounts.list(), activeKey: null });

    expect(matrixSessionFor(deps, key)).toBeNull();
    await expect(kept?.request(WHOAMI)).resolves.toMatchObject({
      ok: false,
      error: { status: 401 },
    });
  });
});
