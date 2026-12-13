/**
 * Tests for reading an account's granted scopes and role (decision 8).
 */

import { describe, expect, it } from 'vitest';

import { grantedScopes, hasAdminScopes, isAdmin } from './accountRole';
import type { StoredAccount } from './accountStore';

const ACCOUNT: StoredAccount = {
  key: 'https://wired.example#1',
  origin: 'https://wired.example',
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'tok-lain',
  refreshToken: null,
  expiresAt: null,
};

describe(grantedScopes, () => {
  it.each(['read write', '  read   write '])('splits %j on whitespace', (scope) => {
    expect(grantedScopes(scope, 'push')).toStrictEqual(['read', 'write']);
  });

  it('falls back to the requested scopes when the server names none', () => {
    expect(grantedScopes('', 'read write')).toStrictEqual(['read', 'write']);
  });
});

describe(isAdmin, () => {
  it.each([
    { name: 'true', account: { ...ACCOUNT, isAdmin: true }, expected: true },
    { name: 'false', account: { ...ACCOUNT, isAdmin: false }, expected: false },
    { name: 'absent', account: ACCOUNT, expected: false },
  ])('reads $name', ({ account, expected }) => {
    expect(isAdmin(account)).toBe(expected);
  });
});

describe(hasAdminScopes, () => {
  it.each([
    { scopes: ['admin'], expected: true },
    { scopes: ['admin:read', 'admin:write'], expected: true },
    { scopes: ['admin:read'], expected: false },
    { scopes: ['admin:read:accounts', 'admin:write:accounts'], expected: false },
  ])('answers $expected for $scopes', ({ scopes, expected }) => {
    expect(hasAdminScopes({ ...ACCOUNT, scopes })).toBe(expected);
  });

  it('answers false for an account stored without scopes', () => {
    expect(hasAdminScopes(ACCOUNT)).toBe(false);
  });
});
