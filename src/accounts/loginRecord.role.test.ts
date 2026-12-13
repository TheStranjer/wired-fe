/**
 * Tests for the role and scopes a finished login stores (decision 8).
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { toAdd } from './loginRecord';
import type { Token } from '../api/oauth';
import { AccountSchema } from '../api/schemas/account';

const ORIGIN = 'https://wired.example';

const WIRE = {
  id: '1',
  username: 'lain',
  acct: 'lain',
  display_name: 'Lain',
  created_at: '2024-03-01T00:00:00.000Z',
  note: '',
  url: `${ORIGIN}/users/lain`,
  avatar: `${ORIGIN}/avi.png`,
  header: `${ORIGIN}/banner.png`,
  followers_count: 0,
  following_count: 0,
  statuses_count: 0,
};

const TOKEN: Token = {
  access_token: 'tok-lain',
  token_type: 'Bearer',
  scope: 'read write follow push admin:read admin:write',
  refresh_token: null,
  expires_in: null,
};

/** The record stored for the account that {@link wire} describes. */
function record(wire: object) {
  return toAdd({ origin: ORIGIN }, { account: v.parse(AccountSchema, wire), token: TOKEN }, 0);
}

describe(toAdd, () => {
  it('keeps an admin role and the granted scopes', () => {
    const stored = record({ ...WIRE, pleroma: { is_admin: true, is_moderator: true } });

    expect(stored).toMatchObject({
      isAdmin: true,
      isModerator: true,
      scopes: ['read', 'write', 'follow', 'push', 'admin:read', 'admin:write'],
    });
  });

  it('reads an account without a pleroma block as no role', () => {
    expect(record(WIRE)).toMatchObject({ isAdmin: false, isModerator: false });
  });
});
