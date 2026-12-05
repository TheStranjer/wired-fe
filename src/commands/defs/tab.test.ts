/** Tests for `/tab next|prev`: the focused window's tabs, and the `[` and `]` keys. */
import { describe, expect, it, vi } from 'vitest';

import { command } from './tab';
import type { FeatureFlag } from '../../capabilities/capabilities';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { type WindowRef, windowId } from '../../windows/model';
import type { CommandContext } from '../types';

const ACCOUNT = accountOn('https://wired.example', 'lain');
const PROFILE: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: '9' };
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };

/** A signed-in context with {@link ref}'s window focused; the status window for none. */
function focused(ref?: WindowRef, flags: readonly FeatureFlag[] = []): CommandContext {
  const signedIn = signedInOn(ACCOUNT, capabilitiesOn('wired', flags)).reduce(
    appReducer,
    initialAppState(),
  );
  const state =
    ref === undefined
      ? signedIn
      : appReducer(signedIn, { type: 'windows', action: { type: 'open', ref, title: 'w' } });
  return fakeCommandContext({ state, windows: state.windows, dispatchWindows: vi.fn() });
}

describe('/tab', () => {
  it.each([
    ['next', 'replies'],
    ['prev', 'media'],
  ])('%s steps a profile from Posts to %s', async (step, tab) => {
    const context = focused(PROFILE);

    await expect(command.run(step, context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'setTab',
      id: windowId(PROFILE),
      tab,
    });
  });

  it('cycles the filter of a notifications window', async () => {
    const context = focused(NOTIFS);

    await expect(command.run('NEXT', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'setFilter',
      id: windowId(NOTIFS),
      filter: 'mentions',
    });
  });

  it.each([
    ['favourites', 'next', [], 'boosts'],
    ['favourites', 'prev', [], 'boosts'],
    ['boosts', 'next', [], 'favourites'],
    ['favourites', 'prev', ['emojiReactions'], 'reactions'],
    ['boosts', 'next', ['emojiReactions'], 'reactions'],
    ['reactions', 'next', ['emojiReactions'], 'favourites'],
  ] as const)('steps an engagement window from %s %s (%j) to %s', async (...row) => {
    const [from, step, flags, to] = row;
    const ref: WindowRef = { kind: 'engagement', accountKey: ACCOUNT.key, target: '7', tab: from };
    const context = focused(ref, flags);

    await expect(command.run(step, context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { ...ref, tab: to },
      title: 'w',
    });
    expect(context.dispatchWindows).toHaveBeenLastCalledWith({ type: 'close', id: windowId(ref) });
  });

  it('steps an engagement window that names no tab as Favourites', async () => {
    const ref: WindowRef = { kind: 'engagement', accountKey: ACCOUNT.key, target: '7' };
    const context = focused(ref);

    await expect(command.run('next', context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledWith({
      type: 'open',
      ref: { ...ref, tab: 'boosts' },
      title: 'w',
    });
  });

  it('says a window without tabs has none', async () => {
    const context = focused();

    await expect(command.run('next', context)).resolves.toStrictEqual({
      ok: false,
      message: 'This window has no tabs',
    });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('shows its usage for any other word', async () => {
    const outcome = await command.run('sideways', focused(PROFILE));

    expect(outcome).toMatchObject({
      ok: false,
      message: expect.stringContaining(command.usage) as unknown,
    });
  });

  it('is bound to [ and ] in navigation mode', () => {
    expect(command.summary).toBe("Cycle the focused window's tabs");
    expect(command.bindings).toStrictEqual([
      { mode: 'navigation', chord: '[', args: 'prev' },
      { mode: 'navigation', chord: ']', args: 'next' },
    ]);
  });
});
