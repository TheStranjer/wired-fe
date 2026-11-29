/**
 * Tests for the Matrix identity an account record carries (decision 20): a
 * record stored before Matrix sign-in existed migrates to `matrix: null`, an
 * identity round-trips and survives a token refresh, an account added without
 * the field is stored with null, and a malformed identity invalidates the list.
 */
import { describe, expect, it } from 'vitest';

import { type StoredAccount, accountKey, createAccountStore } from './accountStore';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';

const ORIGIN = 'https://wired.example';

/** The fields every record has, before any Matrix identity. */
const BARE: Omit<StoredAccount, 'key' | 'matrix'> = {
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'tok-lain',
  refreshToken: 'refresh-lain',
  expiresAt: 1_700_000_000_000,
};

const KEY = accountKey(ORIGIN, '1');
const MATRIX = { userId: '@lain:wired.example', deviceId: 'ABCDE12345' };

describe('account record Matrix identity', () => {
  it('migrates a record stored without a matrix field to matrix null', () => {
    const store = createStore('accounts', memoryBackend());
    store.set('list', [{ key: KEY, ...BARE }]);

    expect(createAccountStore(store).list()).toStrictEqual([{ key: KEY, ...BARE, matrix: null }]);
  });

  it('stores the identity and keeps it through a token refresh', () => {
    const accounts = createAccountStore(createStore('accounts', memoryBackend()));

    expect(accounts.add({ ...BARE, matrix: MATRIX })).toStrictEqual({
      key: KEY,
      ...BARE,
      matrix: MATRIX,
    });

    accounts.updateTokens(KEY, { token: 'next', refreshToken: null, expiresAt: null });

    expect(accounts.get(KEY)).toStrictEqual({
      key: KEY,
      ...BARE,
      token: 'next',
      refreshToken: null,
      expiresAt: null,
      matrix: MATRIX,
    });
  });

  it('stores matrix null for an account added without the field', () => {
    const accounts = createAccountStore(createStore('accounts', memoryBackend()));

    expect(accounts.add(BARE).matrix).toBeNull();
  });

  it('reads an empty list when a stored identity is malformed', () => {
    const store = createStore('accounts', memoryBackend());
    store.set('list', [{ key: KEY, ...BARE, matrix: { userId: 7 } }]);

    expect(createAccountStore(store).list()).toStrictEqual([]);
  });
});
