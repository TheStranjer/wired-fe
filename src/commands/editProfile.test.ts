/**
 * `/profile edit`: it opens the editor of the posting account, works through
 * `/as` with `--in` and refuses with nobody signed in.
 */
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './defs/as';
import { command as whois } from './defs/whois';
import { editProfileAs } from './editProfile';
import { NOT_LOGGED_IN, OK } from './outcome';
import type { CommandContext } from './types';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { fakeCommandContext } from '../test/commandContext';

const ORIGIN = 'https://wired.example';

/** A signed-in account called {@link name}. */
function account(id: string, name: string): StoredAccount {
  return {
    key: accountKey(ORIGIN, id),
    origin: ORIGIN,
    accountId: id,
    handle: `${name}@wired.example`,
    token: 'never-logged',
    refreshToken: null,
    expiresAt: null,
  };
}

const LAIN = account('1', 'lain');
const ALICE = account('2', 'alice');

/** The open action of {@link owner}'s editor. */
function opening(owner: StoredAccount) {
  return {
    type: 'open',
    ref: { kind: 'editProfile', accountKey: owner.key, target: null },
    title: `edit profile · @${owner.handle}`,
  };
}

/** A context with both accounts signed in and stored, lain active. */
function signedIn(): CommandContext {
  const state = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [LAIN, ALICE],
    activeKey: LAIN.key,
  });
  const context = fakeCommandContext({ state, windows: state.windows });
  context.stores.accounts.add(LAIN);
  context.stores.accounts.add(ALICE);
  return context;
}

describe('/profile edit', () => {
  it('opens the active account’s editor from a window with no account', async () => {
    const context = signedIn();

    await expect(whois.run('edit', context)).resolves.toStrictEqual(OK);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(LAIN));
  });

  it('opens the editor of the account the focused window posts as', async () => {
    const base = signedIn();
    const state = appReducer(base.state, {
      type: 'windows',
      action: {
        type: 'open',
        ref: { kind: 'home', accountKey: ALICE.key, target: null },
        title: 'home',
      },
    });
    const context = { ...base, state, windows: state.windows };

    await whois.run('Edit', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(ALICE));
  });

  it('refuses with nobody signed in', async () => {
    const context = fakeCommandContext();

    await expect(whois.run('edit', context)).resolves.toStrictEqual(NOT_LOGGED_IN);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('opens another account’s editor through /as, posting nothing', async () => {
    const context = signedIn();

    await expect(as.run('alice /profile edit', context)).resolves.toStrictEqual(OK);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(ALICE));
    expect(context.print).not.toHaveBeenCalled();
  });

  it('places the /as editor by --in', async () => {
    const context = signedIn();

    await as.run('alice /wi EDIT --in float', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: opening(ALICE),
      placement: 'float',
    });
  });

  it.each(['hello', '/help edit', '/profile @eiri@wired.example'])(
    'leaves “%s” after /as to be posted',
    (text) => {
      expect(editProfileAs(text, ALICE, fakeCommandContext({ print: vi.fn() }))).toBeNull();
    },
  );
});
