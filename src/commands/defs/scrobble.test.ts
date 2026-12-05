/**
 * `/scrobble`: the window it opens, the link it fills in, the listens it posts
 * at once, who `/as` posts them as, and where the command does not exist.
 */
import { describe, expect, it, vi } from 'vitest';

import { command as postAs } from './as';
import { command } from './scrobble';
import type { Capabilities } from '../../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import type { AppState } from '../../state/appState';
import { fakeCommandContext } from '../../test/commandContext';
import {
  LISTENER,
  SCROBBLE_ORIGIN,
  SCROBBLE_WINDOW,
  scrobbleState,
  serveScrobble,
} from '../../test/scrobble';
import { availableCommands } from '../available';
import { buildRegistry } from '../registry';
import type { CommandContext } from '../types';

const OPENING = {
  type: 'open',
  ref: { kind: 'scrobble', accountKey: LISTENER.key, target: null },
  title: 'scrobble · @lain@wired.example',
};

/** A context of the signed-in listener on {@link capabilities}. */
function contextOn(
  capabilities: Capabilities = WIRED_CAPABILITIES,
  state: AppState = scrobbleState(capabilities),
): CommandContext {
  const context = fakeCommandContext({ state, windows: state.windows });
  context.stores.accounts.add({
    origin: SCROBBLE_ORIGIN,
    accountId: '1',
    handle: LISTENER.handle,
    token: LISTENER.token,
    refreshToken: null,
    expiresAt: null,
  });
  return context;
}

/** Whether `/scrobble` exists for an account whose backend has {@link capabilities}. */
function shown(capabilities: Capabilities): boolean {
  const registry = buildRegistry([command]);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  const scope = { signedIn: true, capabilities };
  return availableCommands(registry.value, scope).byName.has('scrobble');
}

describe('/scrobble', () => {
  it('opens the window of the posting account', async () => {
    const context = contextOn();

    await expect(command.run('', context)).resolves.toStrictEqual({ ok: true });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(OPENING);
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('places the window as --in says', async () => {
    const context = contextOn();

    await command.run('--in float', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: OPENING,
      placement: 'float',
    });
  });

  it('opens the window with a lone address as its link', async () => {
    const context = contextOn();

    await command.run('https://music.example/duvet', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(OPENING);
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'scrobbleEdit',
      windowId: SCROBBLE_WINDOW,
      patch: { link: 'https://music.example/duvet', asked: true },
    });
  });

  it.each([
    ['bôa - Duvet', { title: 'Duvet', artist: 'bôa' }, '♪ Now playing: bôa — Duvet'],
    ['Just A Title', { title: 'Just A Title' }, '♪ Now playing: Just A Title'],
  ])('posts %j at once', async (text, track, line) => {
    const sent = serveScrobble();
    const context = contextOn();

    await expect(command.run(text, context)).resolves.toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([{ ...track, visibility: 'public' }]);
    expect(context.print).toHaveBeenCalledExactlyOnceWith(line);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('posts public when the default audience is local', async () => {
    const sent = serveScrobble();
    const state = scrobbleState(WIRED_CAPABILITIES, [
      { type: 'settings', settings: { defaultVisibility: 'local' } },
    ]);

    await command.run('Duvet', contextOn(WIRED_CAPABILITIES, state));

    expect(sent).toStrictEqual([{ title: 'Duvet', visibility: 'public' }]);
  });

  it('answers the server’s 422 message', async () => {
    serveScrobble({ error: 'Title is blank' }, 422);
    const context = contextOn();

    await expect(command.run('Duvet', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Title is blank',
    });
    expect(context.print).not.toHaveBeenCalled();
  });

  it('refuses a title over 255 characters without a request', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch');

    await expect(command.run('a'.repeat(256), contextOn())).resolves.toStrictEqual({
      ok: false,
      message: 'A title is at most 255 characters.',
    });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('refuses while signed out', async () => {
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('refuses a posting account whose server takes no listens', async () => {
    const context = contextOn(MASTODON_CAPABILITIES);

    const outcome = await command.run('', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('exists only where the backend takes listens', () => {
    expect(shown(WIRED_CAPABILITIES)).toBe(true);
    expect(shown(MASTODON_CAPABILITIES)).toBe(false);
  });

  it('describes itself', () => {
    expect(command.usage).toBe('/scrobble [<url>|<text>] [--in <placement>]');
    expect(command.summary).toBe("Post what you're listening to");
  });
});

describe('/as … /scrobble', () => {
  it('posts as the named account', async () => {
    const sent = serveScrobble();
    const context = contextOn();

    await postAs.run('@lain@wired.example /scrobble bôa - Duvet', context);

    expect(sent).toStrictEqual([{ title: 'Duvet', artist: 'bôa', visibility: 'public' }]);
    expect(context.print).toHaveBeenCalledExactlyOnceWith('♪ Now playing: bôa — Duvet');
  });

  it('opens the named account’s window', async () => {
    const context = contextOn();

    await postAs.run('@lain@wired.example /scrobble', context);

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(OPENING);
  });
});
