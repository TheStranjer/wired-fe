/**
 * Tests for /bookmarks: its definition and `Ctrl+B B`, the one window per
 * account titled with the full handle, whose account it opens (the posting
 * account, else the active one), `--in`, `/as`, posted text and the refusal
 * with nobody signed in.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command as as } from './as';
import { command } from './bookmarks';
import type { AppState } from '../../state/appState';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { BOB, LAIN, signedInBoth } from '../../test/bookmarkDesk';
import { fakeCommandContext } from '../../test/commandContext';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { buildRegistry } from '../registry';
import type { CommandContext } from '../types';

/** The ask that opens {@link account}'s bookmarks. */
function opening(account: typeof LAIN): unknown {
  return {
    type: 'open',
    ref: { kind: 'bookmarks', accountKey: account.key, target: null },
    title: `bookmarks · @${account.handle}`,
  };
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

describe('/bookmarks', () => {
  it('declares its name, grammar, summary and Ctrl+B B in both modes', () => {
    expect(command.name).toBe('bookmarks');
    expect(command.usage).toBe('/bookmarks [text] [--in <placement>]');
    expect(command.summary).toBe('Open your bookmarks');
    expect(command.bindings).toStrictEqual([
      { mode: 'insert', chord: 'Ctrl+b Shift+b', args: '' },
      { mode: 'navigation', chord: 'Ctrl+b Shift+b', args: '' },
    ]);
  });

  it('opens the active account’s bookmarks where nothing else decides', async () => {
    const context = contextOver(signedInBoth());

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(LAIN));
  });

  it('opens the posting account’s bookmarks over the active one', async () => {
    const state = appReducer(signedInBoth(), { type: 'settings', settings: { postAs: BOB.key } });
    const context = contextOver(state);

    await command.run('', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(BOB));
  });

  it('places the window as --in says', async () => {
    const context = contextOver(signedInBoth());

    await command.run('--in float', context);

    expect(context.dispatch).toHaveBeenCalledWith({
      type: 'openPlaced',
      action: opening(LAIN),
      placement: 'float',
    });
  });

  it('opens another account’s bookmarks through /as, posting nothing', async () => {
    const context = contextOver(signedInBoth());

    await expect(as.run('bob /bookmarks', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(opening(BOB));
  });

  it('still posts any other line given to /as', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(`${BOB.origin}/api/v1/statuses`, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(status('9'));
      }),
    );
    const context = contextOver(signedInBoth());

    await as.run('bob /unknown', context);
    await as.run('bob //bookmarks', context);

    expect(sent).toStrictEqual([
      { status: '/unknown', visibility: 'public', language: 'en' },
      { status: '//bookmarks', visibility: 'public', language: 'en' },
    ]);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('posts text after it as the account and only confirms it', async () => {
    server.use(http.post(`${LAIN.origin}/api/v1/statuses`, () => HttpResponse.json(status('9'))));
    const context = contextOver(signedInBoth());

    await expect(command.run('sup', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'print', text: `posted as @${LAIN.handle}` }),
    );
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
