/**
 * Tests for /trending: its definition, whose account it opens (the active one,
 * or `/as`'s), `--in`, posted text, the refusal where the account's instance
 * shows no trending posts and the one with nobody signed in.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './as';
import { command } from './trending';
import type { Capabilities } from '../../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { BOB, LAIN, signedInBoth } from '../../test/bookmarkDesk';
import { fakeCommandContext } from '../../test/commandContext';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { buildRegistry } from '../registry';
import type { CommandContext } from '../types';

/** The ask that opens {@link account}'s trending window. */
function opening(account: typeof LAIN, title = 'trending'): unknown {
  return {
    type: 'open',
    ref: { kind: 'trending', accountKey: account.key, target: null },
    title,
  };
}

/** Both accounts signed in, their one instance carrying {@link capabilities}. */
function signedIn(capabilities: Capabilities = WIRED_CAPABILITIES): AppState {
  return appReducer(signedInBoth(), {
    type: 'profile',
    profile: { origin: LAIN.origin, title: 'wired', capabilities },
  });
}

/** A context over {@link state} whose registry holds this command and whose stores know both accounts. */
function contextOver(state: AppState): CommandContext {
  const registry = buildRegistry([command, as]);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  const context = fakeCommandContext({
    state,
    windows: state.windows,
    registry: registry.value,
    dispatchWindows: vi.fn(),
  });
  for (const account of [LAIN, BOB]) {
    context.stores.accounts.add(account);
  }
  return context;
}

describe('/trending', () => {
  it('declares its name, grammar, summary and the flag it needs', () => {
    expect(command.name).toBe('trending');
    expect(command.usage).toBe('/trending [text] [--in <placement>]');
    expect(command.summary).toBe('Open the posts trending on your server');
    expect(command.requires).toBe('trends');
  });

  it('opens the active account’s trending posts', async () => {
    const context = contextOver(signedIn());

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(LAIN));
  });

  it('opens another account’s through /as', async () => {
    const context = contextOver(signedIn());

    await expect(as.run('bob /trending', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(BOB, 'trending/bob'));
  });

  it('places the window as --in says', async () => {
    const context = contextOver(signedIn());

    await command.run('--in float', context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: opening(LAIN),
      placement: 'float',
    });
  });

  it('posts text after it as the account and only confirms it', async () => {
    server.use(http.post(`${LAIN.origin}/api/v1/statuses`, () => HttpResponse.json(status('9'))));
    const context = contextOver(signedIn());

    await expect(command.run('sup', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'print', text: `posted as @${LAIN.handle}` }),
    );
  });

  it('refuses where the posting account’s instance shows no trending posts', async () => {
    const context = contextOver(signedIn(MASTODON_CAPABILITIES));

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: `@${LAIN.handle}'s server (Mastodon) can't show trending posts`,
    });

    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses with nobody signed in', async () => {
    const context = contextOver(initialAppState());

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });

    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });
});
