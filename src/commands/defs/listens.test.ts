/**
 * Tests for `/listens` (decision 23): the window opened for the posting
 * account, a handle, a post label and through `/as`; the refusals; hidden
 * without the capability; and the definition. Its hotkeys are in
 * src/keys/keymap.listens.test.ts.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as postAs } from './as';
import { command } from './listens';
import { accountKey } from '../../accounts/accountStore';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { anonKey } from '../../state/anonAccount';
import { type AppState, initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { TEST_DATE, status } from '../../test/fixtures';
import { homeContext } from '../../test/homeWindow';
import { server } from '../../test/server';
import { availableCommands } from '../available';
import { buildRegistry } from '../registry';
import type { CommandContext, Registry } from '../types';

const ORIGIN = 'https://wired.example';
const LAIN_KEY = accountKey(ORIGIN, '1');
const BOB_KEY = accountKey(ORIGIN, '2');

const NINE_WIRE = {
  id: '9',
  username: 'nine',
  acct: 'nine@pleroma.example',
  display_name: 'Nine',
  created_at: TEST_DATE,
  note: '',
  url: 'https://pleroma.example/@nine',
  avatar: 'https://pleroma.example/avi.png',
  header: 'https://pleroma.example/banner.png',
  followers_count: 3,
  following_count: 4,
  statuses_count: 5,
};

const BOB = {
  key: BOB_KEY,
  origin: ORIGIN,
  accountId: '2',
  handle: 'bob@wired.example',
  token: 'bob-token',
  refreshToken: null,
  expiresAt: null,
};

const BY_NINE = status('n', { account: NINE_WIRE });

/** What the window list is asked for. */
function opening(viewer: string, id: string, handle: string): unknown {
  return {
    type: 'open',
    ref: { kind: 'listens', accountKey: viewer, target: id },
    title: `♪ @${handle}`,
  };
}

/** {@link state} knowing the instance at {@link ORIGIN}, with scrobbles unless {@link flags} says not. */
function detected(state: AppState, flags: readonly 'scrobbles'[] = ['scrobbles']): AppState {
  const capabilities = capabilitiesOn('wired', flags);
  return appReducer(state, {
    type: 'profile',
    profile: { origin: ORIGIN, title: 'wired', capabilities },
  });
}

/** Lain's home window showing nine's post, with bob stored for `/as`. */
function context(flags?: readonly 'scrobbles'[]): CommandContext {
  const home = homeContext([BY_NINE]);
  home.stores.accounts.add(BOB);
  const known = detected(home.state, flags);
  return { ...home, state: { ...known, accounts: [...known.accounts, BOB] } };
}

function serveLookup(): void {
  server.use(http.get(`${ORIGIN}/api/v1/accounts/lookup`, () => HttpResponse.json(NINE_WIRE)));
}

/** The registry of `/listens` alone as a backend with {@link flags} sees it. */
function narrowed(flags: readonly 'scrobbles'[]): Registry {
  const built = buildRegistry([command]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  const capabilities = capabilitiesOn('mastodon', flags);
  return availableCommands(built.value, { signedIn: true, capabilities });
}

/** What a refused `/listens` answers. */
const MESSAGE: unknown = expect.stringContaining("can't share listens");
const REFUSAL = { ok: false, message: MESSAGE };

describe('/listens', () => {
  it('opens the posting account’s own history with no word', async () => {
    const run = context();

    await expect(command.run('', run)).resolves.toStrictEqual({ ok: true });

    expect(run.dispatchWindows).toHaveBeenCalledWith(opening(LAIN_KEY, '1', 'lain@wired.example'));
  });

  it('opens the active account’s history when nothing decides who posts', async () => {
    const two = context();
    const state = { ...two.state, windows: initialAppState().windows };
    const run = { ...two, state };

    await command.run('', run);

    expect(run.dispatchWindows).toHaveBeenCalledWith(opening(LAIN_KEY, '1', 'lain@wired.example'));
  });

  it('opens the account a handle or a post label names', async () => {
    serveLookup();
    const byHandle = context();
    const byLabel = context();

    await command.run('@nine@pleroma.example', byHandle);
    await command.run('a0', byLabel);

    const asked = opening(LAIN_KEY, '9', 'nine@pleroma.example');

    expect(byHandle.dispatchWindows).toHaveBeenCalledWith(asked);
    expect(byLabel.dispatchWindows).toHaveBeenCalledWith(asked);
  });

  it('works through /as, for itself, a handle and a label', async () => {
    serveLookup();
    const run = context();

    await postAs.run('bob /listens', run);
    await postAs.run('bob /listens @nine@pleroma.example', run);
    await postAs.run('bob /listens a0', run);

    const nine = opening(BOB_KEY, '9', 'nine@pleroma.example');

    expect(run.dispatchWindows).toHaveBeenNthCalledWith(
      1,
      opening(BOB_KEY, '2', 'bob@wired.example'),
    );
    expect(run.dispatchWindows).toHaveBeenNthCalledWith(2, nine);
    expect(run.dispatchWindows).toHaveBeenNthCalledWith(3, nine);
  });

  it('refuses an instance without scrobbles, through /as too', async () => {
    const run = context([]);

    await expect(command.run('', run)).resolves.toStrictEqual(REFUSAL);
    await expect(postAs.run('bob /listens', run)).resolves.toStrictEqual(REFUSAL);
    expect(run.dispatchWindows).not.toHaveBeenCalled();
  });

  it('reads signed out where the instance has scrobbles, and not where it has none', async () => {
    const anon = appReducer(context().state, {
      type: 'windows',
      action: {
        type: 'open',
        ref: { kind: 'profile', accountKey: anonKey(ORIGIN), target: '9' },
        title: '@nine',
      },
    });
    const state = appReducer(anon, {
      type: 'statuses',
      windowId: anon.windows.activeId,
      statuses: [BY_NINE],
      where: 'newer',
    });
    const known = { ...context(), state, windows: state.windows };
    const without = { ...known, state: detected(state, []) };

    await expect(command.run('a0', known)).resolves.toStrictEqual({ ok: true });
    await expect(command.run('a0', without)).resolves.toStrictEqual(REFUSAL);
  });

  it('refuses extra words, and while nobody is signed in', async () => {
    await expect(command.run('a0 more', context())).resolves.toStrictEqual({
      ok: false,
      message: 'Usage: /listens [label | @user@host]',
    });
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('is hidden from a backend without scrobbles', () => {
    expect(narrowed([]).byName.has('listens')).toBe(false);
    expect(narrowed(['scrobbles']).byName.has('listens')).toBe(true);
  });

  it('declares its words from the catalog', () => {
    expect(command.name).toBe('listens');
    expect(command.usage).toBe('/listens [label | @user@host]');
    expect(command.summary).toBe("Open an account's listening history");
  });
});
