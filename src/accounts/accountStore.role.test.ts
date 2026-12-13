/**
 * Tests for the role and scopes the account store keeps (decision 8).
 */

import { describe, expect, it } from 'vitest';

import { type StoredAccount, createAccountStore } from './accountStore';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';

const OLD: Omit<StoredAccount, 'key'> = {
  origin: 'https://wired.example',
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'tok-lain',
  refreshToken: null,
  expiresAt: null,
};

const KEY = 'https://wired.example#1';

const ADMIN = { ...OLD, isAdmin: true, isModerator: false, scopes: ['read', 'admin'] };

/** A fresh account store and the {@link createStore} namespace under it. */
function makeStores() {
  const store = createStore('accounts', memoryBackend());
  return { store, accounts: createAccountStore(store) };
}

describe('the stored role and scopes', () => {
  it('lists a record stored without them', () => {
    const { store, accounts } = makeStores();
    store.set('list', [{ key: KEY, ...OLD }]);

    expect(accounts.list()).toStrictEqual([{ key: KEY, ...OLD }]);
  });

  it('keeps them on add', () => {
    const { accounts } = makeStores();

    accounts.add(ADMIN);

    expect(accounts.list()).toStrictEqual([{ key: KEY, ...ADMIN }]);
  });

  it('changes the role with updateRole', () => {
    const { accounts } = makeStores();
    accounts.add(ADMIN);

    accounts.updateRole(KEY, { isAdmin: false, isModerator: true });

    expect(accounts.get(KEY)).toStrictEqual({
      key: KEY,
      ...ADMIN,
      isAdmin: false,
      isModerator: true,
    });
  });

  it('ignores updateRole for an unknown key', () => {
    const { accounts } = makeStores();
    accounts.add(OLD);

    accounts.updateRole('https://nowhere.example#1', { isAdmin: true, isModerator: true });

    expect(accounts.list()).toStrictEqual([{ key: KEY, ...OLD }]);
  });

  it('reads a list with wrongly typed scopes as empty', () => {
    const { store, accounts } = makeStores();
    store.set('list', [{ key: KEY, ...OLD, scopes: 'x' }]);

    expect(accounts.list()).toStrictEqual([]);
  });
});
