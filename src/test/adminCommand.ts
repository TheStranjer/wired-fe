/**
 * What the `/admin` tests share (AGENTS.md "Testing"): a context signed in as
 * lain with a stored record of the test's choosing, and the instance's answer
 * to `verify_credentials`.
 */
import { HttpResponse, http } from 'msw';
import { type Mock, vi } from 'vitest';

import { fakeCommandContext } from './commandContext';
import { server } from './server';
import type { StoredAccount } from '../accounts/accountStore';
import type { CommandContext } from '../commands/types';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';

/** The instance. */
export const ORIGIN = 'https://wired.example';

/** The scopes of a token that was asked for admin access. */
export const SCOPES = ['read', 'write', 'follow', 'push', 'admin:read', 'admin:write'];

/** A context signed in as lain, whose stored record also carries {@link record}. */
export function signedIn(record: Partial<Pick<StoredAccount, 'isAdmin' | 'scopes'>>): {
  readonly context: CommandContext;
  readonly navigate: Mock<CommandContext['navigate']>;
  readonly key: string;
} {
  const navigate: Mock<CommandContext['navigate']> = vi.fn();
  const context = fakeCommandContext({ navigate });
  const added = context.stores.accounts.add({
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'token-1',
    refreshToken: null,
    expiresAt: null,
    ...record,
  });
  const state = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: context.stores.accounts.list(),
    activeKey: added.key,
  });
  return { context: { ...context, state }, navigate, key: added.key };
}

/** Answers `verify_credentials` with that role block (none when omitted); counts the requests. */
export function serveRole(pleroma?: { readonly is_admin: boolean }): {
  readonly requests: () => number;
} {
  let count = 0;
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/verify_credentials`, () => {
      count += 1;
      return HttpResponse.json({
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
        ...(pleroma === undefined ? {} : { pleroma }),
      });
    }),
  );
  return { requests: () => count };
}
