/**
 * Tests for which account opens a Matrix hash route (decision 4, WFE-375):
 * the active account when it has a Matrix session, else the first signed-in
 * account in store order that has one, else nobody.
 */
import { describe, expect, it, vi } from 'vitest';

import { matrixRouteSession } from './matrixRouteSession';
import { type StoredAccount, accountKey } from '../../accounts/accountStore';
import type { MatrixSession } from '../../matrix/session';
import { ACCOUNT } from '../../test/roomWindow';

/** An account on `https://<name>.example`. */
function accountOn(name: string): StoredAccount {
  const origin = `https://${name}.example`;
  return { ...ACCOUNT, key: accountKey(origin, '1'), origin };
}

const A = accountOn('a');
const B = accountOn('b');
const C = accountOn('c');

/** A session lookup that has one for each of {@link keys}, the session naming its account. */
function sessions(...keys: readonly string[]): (key: string) => MatrixSession | null {
  return (key) =>
    keys.includes(key)
      ? {
          accountKey: key,
          userId: '@x:y',
          deviceId: 'D',
          baseUrl: 'https://m.example',
          request: vi.fn(),
        }
      : null;
}

describe(matrixRouteSession, () => {
  it('is the active account’s session when it has one', () => {
    const found = matrixRouteSession(B, [A, B, C], sessions(A.key, B.key));

    expect(found?.accountKey).toBe(B.key);
  });

  it('is the first account in store order with a session when the active one has none', () => {
    const found = matrixRouteSession(A, [A, B, C], sessions(B.key, C.key));

    expect(found?.accountKey).toBe(B.key);
  });

  it('falls through an absent active account to the store', () => {
    expect(matrixRouteSession(null, [A, B], sessions(B.key))?.accountKey).toBe(B.key);
  });

  it('is null when no account has a session', () => {
    expect(matrixRouteSession(A, [A, B], sessions())).toBeNull();
    expect(matrixRouteSession(null, [], sessions(A.key))).toBeNull();
  });
});
