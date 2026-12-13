/**
 * Tests for which OAuth app trades a refresh token (decision 29): a token with
 * the admin scopes came from the app registered for them, any other from the
 * usual one. The instance is served by MSW (src/test/refreshHarness).
 */
import { describe, expect, it } from 'vitest';

import { withFreshToken } from './refreshSession';
import { ADMIN_SCOPES } from '../api/oauth';
import {
  ORIGIN,
  newPair,
  readStatus,
  serveRefresh,
  serveStatus,
  setup,
} from '../test/refreshHarness';

/** Lain, her token granted {@link scopes}, refused once and refreshed. */
async function refreshWith(scopes: string[]): Promise<readonly unknown[]> {
  const { deps, key, accounts, getApp } = setup();
  accounts.add({
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'token-1',
    refreshToken: 'refresh-1',
    expiresAt: null,
    scopes,
  });
  serveStatus('token-2');
  serveRefresh(newPair);
  await withFreshToken(deps, key, readStatus);
  return getApp.mock.calls;
}

describe(withFreshToken, () => {
  it('trades an admin token with the app registered for the admin scopes', async () => {
    const calls = await refreshWith(['read', 'write', 'admin:read', 'admin:write']);

    expect(calls).toStrictEqual([[ORIGIN, ADMIN_SCOPES]]);
  });

  it('trades any other token with the usual app', async () => {
    const calls = await refreshWith(['read', 'write']);

    expect(calls).toStrictEqual([[ORIGIN, undefined]]);
  });
});
