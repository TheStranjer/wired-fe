/**
 * Tests for when WiredFE's own request asks for Matrix the account lacks
 * (WFE-407): a pending login or scopes that name Matrix against an account
 * without it, or another device than the account's.
 */
import { describe, expect, it } from 'vitest';

import { asksNewMatrix } from './asksNewMatrix';
import type { StoredAccount } from '../accounts/accountStore';
import type { PendingLogin } from '../accounts/pendingLogin';

const ORIGIN = 'https://wired.example';
const API = 'urn:matrix:client:api:*';
const DEVICE = 'urn:matrix:client:device:ABC1234567';

/** A signed-in account, with the Matrix identity of {@link deviceId} when given. */
function account(deviceId?: string): StoredAccount {
  return {
    key: `${ORIGIN}#1`,
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'seeded-token',
    refreshToken: null,
    expiresAt: null,
    ...(deviceId === undefined ? {} : { matrix: { userId: '@lain:wired.example', deviceId } }),
  };
}

/** A pending login that asked for Matrix, or not. */
function pending(matrix: boolean): PendingLogin {
  return {
    origin: ORIGIN,
    state: 's1',
    redirectUri: `${ORIGIN}/`,
    createdAt: 1,
    matrix: matrix ? { baseUrl: ORIGIN, deviceId: 'ABC1234567' } : null,
  };
}

describe(asksNewMatrix, () => {
  it('asks when the pending login wants Matrix and the account has none', () => {
    expect(asksNewMatrix({ scope: 'read' }, account(), pending(true))).toBe(true);
  });

  it('asks when the scopes name Matrix and the account has none', () => {
    expect(asksNewMatrix({ scope: `read ${API}` }, account(), null)).toBe(true);
  });

  it('does not ask for a plain login', () => {
    expect(asksNewMatrix({ scope: 'read write' }, account(), pending(false))).toBe(false);
  });

  it('does not ask without a scope or a pending login', () => {
    expect(asksNewMatrix({}, account(), null)).toBe(false);
  });

  it('does not ask when the account already has the requested device', () => {
    const query = { scope: `read ${API} ${DEVICE}` };

    expect(asksNewMatrix(query, account('ABC1234567'), pending(true))).toBe(false);
  });

  it('asks when the request names another device than the account’s', () => {
    const query = { scope: `read ${API} urn:matrix:org.matrix.msc2967.client:device:ZZZ` };

    expect(asksNewMatrix(query, account('ABC1234567'), null)).toBe(true);
  });

  it('does not ask when an account with Matrix is asked for no device', () => {
    expect(asksNewMatrix({ scope: `read ${API}` }, account('ABC1234567'), null)).toBe(false);
  });
});
